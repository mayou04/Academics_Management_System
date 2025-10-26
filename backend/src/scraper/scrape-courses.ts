import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import yaml from "js-yaml"; // install with: pnpm add js-yaml && pnpm add -D @types/js-yaml

(async () => {
  const browser = await chromium.launch({ headless: true }); // headless for lower resource usage
  const page = await browser.newPage();

  const dataDir = path.join(process.cwd(), "data");
  const outputPath = path.join(dataDir, "courses-scraped.yaml");

  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);

  let allCourses: unknown[] = [];

  const argv = process.argv.slice(2);
  const getFlag = (name: string) => {
    const idx = argv.indexOf(name);
    if (idx >= 0 && idx + 1 < argv.length) return argv[idx + 1];
    return undefined;
  };

  const cliFlagSubject = getFlag("--subject");
  const cliFlagTerm = getFlag("--term");
  const firstPositional = argv.find((a) => !a.startsWith("-"));

  const prefixCandidate = cliFlagSubject || firstPositional;
  if (!prefixCandidate) {
    console.error(
      "ERROR: No course prefix provided. Please provide a prefix via --subject or as the first positional argument.",
    );
    process.exit(1);
  }
  const prefix = String(prefixCandidate);

  if (!cliFlagTerm) {
    console.error("ERROR: No term provided. Please provide the term via --term <TERM>.");
    process.exit(1);
  }
  const scrapeTerm = String(cliFlagTerm);
  console.log(`Using subject: ${prefix} and term: ${scrapeTerm} (flags)`);

  // Template URL with {page} placeholder. Insert URL-encoded prefix value into the
  // filter%5B27%5D parameter (this controls department/prefix filtering).
  const baseTemplate = `https://catalog.stonybrook.edu/content.php?filter%5B27%5D=${encodeURIComponent(
    prefix,
  )}&filter%5B29%5D=&filter%5Bcourse_type%5D=-1&filter%5Bkeyword%5D=&filter%5B32%5D=1&filter%5Bcpage%5D={page}&cur_cat_oid=7&expand=&navoid=225&search_database=Filter&filter%5Bexact_match%5D=1#acalog_template_course_filter`;

  // Load first page to detect how many pages exist from the pagination row
  const firstUrl = baseTemplate.replace("{page}", "1");
  await page.goto(firstUrl, { waitUntil: "domcontentloaded" });

  // Determine maximum page number from the pagination anchors (if present)
  const maxPage = await page.evaluate(() => {
    // Look for the table row that contains the Page: links (example in the HTML)
    const container = Array.from(document.querySelectorAll("tr td[colspan]")).find(
      (td) => td.textContent && td.textContent.includes("Page:"),
    );
    if (!container) {
      // fallback: find any links that include "filter%5Bcpage%5D=" in href
      const anchors = Array.from(document.querySelectorAll('a[href*="filter%5Bcpage%5D="]'));
      const nums = anchors.map((a) => parseInt((a.textContent || "").trim())).filter((n) => !Number.isNaN(n));
      return nums.length ? Math.max(...nums) : 1;
    }

    const pageAnchors = Array.from(container.querySelectorAll('a[aria-label^="Page"]'));
    const nums = pageAnchors.map((a) => parseInt((a.textContent || "").trim())).filter((n) => !Number.isNaN(n));
    if (nums.length) return Math.max(...nums);

    // If no numeric anchors found, try any numeric text inside the container
    const allNumbers = Array.from(container.textContent!.matchAll(/\b(\d+)\b/g)).map((m) => parseInt(m[1]));
    return allNumbers.length ? Math.max(...allNumbers) : 1;
  });

  console.log(`Detected ${maxPage} page(s) to scrape`);

  for (let pageNum = 1; pageNum <= maxPage; pageNum++) {
    const url = baseTemplate.replace("{page}", String(pageNum));
    console.log(`Scraping page ${pageNum}`);
    // console.log(`Navigating to: ${url}`);
    await page.goto(url, { waitUntil: "domcontentloaded" });

    const courseLinks = await page.$$(`a[href^="preview_course_nopop.php"]`);
    const allPageCourses: unknown[] = [];

    // Click all links to expand
    for (let i = 0; i < courseLinks.length; i++) {
      await courseLinks[i].click();
    }

    await page.waitForTimeout(8000); // wait for all to load

    // Extract all courses once
    const courseData = await page.evaluate(() => {
      const tdSections = Array.from(document.querySelectorAll("td.coursepadding"));
      const results: unknown[] = [];

      for (const td of tdSections) {
        const divs = td.querySelectorAll("div");
        const infoDiv = divs[2] || divs[1];
        if (!infoDiv) continue;

        const text = infoDiv.innerText.trim();

        const titleMatch = text.match(/^([A-Z]{2,4}\s*\d+)\s*[-–]\s*(.+?)\s*\n/);
        const code = titleMatch ? titleMatch[1].trim() : null;
        const title = titleMatch ? titleMatch[2].trim() : null;
        const credits = text.match(/(\d+(?:-\d+)?)\s*credits?/i)?.[1] ?? null;
        const prerequisites = text.match(/Prerequisite\(s\):\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        // Pre- or Corequisite (explicit line)
        const preOrCore = text.match(/Pre[- ]?or[- ]?Corequisite(?:s)?[:：]?\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        const advisoryPrerequisites = text.match(/Advisory\s*(?:Prereq|Preq)[:：]\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        const corequisites = text.match(/Corequisite\(s\):\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        const antirequisites = text.match(/Anti[-\s]?requisite[:：]\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        const sbcRaw = text.match(/SBC:\s*([A-Z\+, \n]+)/i)?.[1]?.trim() ?? null;
        const sbcs = sbcRaw
          ? sbcRaw
              .split(/[,+]/)
              .map((s) => s.trim())
              .filter(Boolean)
          : [];
        const grading = text.match(/Graded\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        const notes = text.match(/Not for credit[^\n]+/i)?.[0]?.trim() ?? null;

        const description = text
          .replace(/^.*?\n/, "")
          .split(/(?:\d+\s*credits?|Prerequisite\(s\):)/i)[0]
          .trim();

        results.push({
          code,
          title,
          description,
          credits,
          prerequisites,
          preOrCorequisite: preOrCore,
          advisoryPrerequisites,
          corequisites,
          antirequisites,
          sbcs,
          grading,
          notes,
        });
      }

      return results;
    });

    if (courseData.length > 0) {
      allPageCourses.push(...courseData);
      console.log(`Page ${pageNum}: added ${courseData.length} courses`);

      // Append this page's courses into the running accumulator
      allCourses.push(...allPageCourses);
    } else {
      console.log(`Page ${pageNum}: no courses found`);
    }

    // Write the accumulated courses to disk atomically (overwrite each page)
    try {
      const tempPath = `${outputPath}.tmp`;
      fs.writeFileSync(tempPath, yaml.dump(allCourses, { noRefs: true, indent: 2 }), "utf-8");
      fs.renameSync(tempPath, outputPath);
    } catch (e) {
      console.error("Failed to write courses to disk:", e);
    }
  }

  await browser.close();
  console.log(`Final total: ${allCourses.length} courses saved to ${outputPath}`);
})();
