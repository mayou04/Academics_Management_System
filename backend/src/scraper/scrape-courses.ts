// TP: ChatGPT 4.1
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import yaml from "js-yaml"; // install with: pnpm add js-yaml && pnpm add -D @types/js-yaml

(async () => {
  // Launches chromium browser
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const dataDir = path.join(process.cwd(), "data");
  const outputPath = path.join(dataDir, "courses-scraped.yaml");

  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);

  let allCourses: unknown[] = [];

  // Obtains the arguments & error checking
  const argv = process.argv.slice(2);
  const getFlag = (name: string) => {
    const idx = argv.indexOf(name);
    if (idx >= 0 && idx + 1 < argv.length) return argv[idx + 1];
    return undefined;
  };

  const cliFlagSubject = getFlag("--subject");
  const cliFlagTerm = getFlag("--term");
  const cliFlagSemesterId = getFlag("--semesterId");
  const firstPositional = argv.find((a) => !a.startsWith("-"));

  const prefixCandidate = cliFlagSubject || firstPositional;
  if (!prefixCandidate) {
    console.error(
      "ERROR: No course prefix provided. Please provide a prefix via --subject or as the first positional argument.",
    );
    process.exit(1);
  }
  const prefix = String(prefixCandidate);

  if (!cliFlagTerm && !cliFlagSemesterId) {
    console.error("ERROR: No term or semesterId provided. Please provide --term <TERM> or --semesterId <ID>.");
    process.exit(1);
  }
  const scrapeTerm = cliFlagTerm ? String(cliFlagTerm) : "";
  const semesterId = cliFlagSemesterId ? Number(cliFlagSemesterId) : undefined;

  console.log(`Using subject: ${prefix} and term: ${scrapeTerm} semesterId: ${semesterId}`);

  // Select catalog link based on term/semesterId
  let baseTemplate: string;
  if (semesterId === 1258) {
    baseTemplate = `https://catalog.stonybrook.edu/content.php?filter%5B27%5D=${encodeURIComponent(
      prefix,
    )}&filter%5B29%5D=&filter%5Bcourse_type%5D=-1&filter%5Bkeyword%5D=&filter%5B32%5D=1&filter%5Bcpage%5D={page}&cur_cat_oid=7&expand=&navoid=225&search_database=Filter&filter%5Bexact_match%5D=1#acalog_template_course_filter`;
  } else {
    baseTemplate = `https://catalog.stonybrook.edu/content.php?filter%5B27%5D=${encodeURIComponent(
      prefix,
    )}&filter%5B29%5D=&filter%5Bcourse_type%5D=-1&filter%5Bkeyword%5D=&filter%5B32%5D=1&filter%5Bcpage%5D={page}&cur_cat_oid=8&expand=&navoid=484&search_database=Filter&filter%5Bexact_match%5D=1#acalog_template_course_filter`;
  }

  // Load first page to detect how many pages exist from the pagination row
  const firstUrl = baseTemplate.replace("{page}", "1");
  await page.goto(firstUrl, { waitUntil: "domcontentloaded" });

  // Determine maximum page number
  const maxPage = await page.evaluate(() => {
    const container = Array.from(document.querySelectorAll("tr td[colspan]")).find(
      (td) => td.textContent && td.textContent.includes("Page:"),
    );
    if (!container) {
      const anchors = Array.from(document.querySelectorAll('a[href*="filter%5Bcpage%5D="]'));
      const nums = anchors.map((a) => parseInt((a.textContent || "").trim())).filter((n) => !Number.isNaN(n));
      return nums.length ? Math.max(...nums) : 1;
    }

    const pageAnchors = Array.from(container.querySelectorAll('a[aria-label^="Page"]'));
    const nums = pageAnchors.map((a) => parseInt((a.textContent || "").trim())).filter((n) => !Number.isNaN(n));
    if (nums.length) return Math.max(...nums);

    const allNumbers = Array.from(container.textContent!.matchAll(/\b(\d+)\b/g)).map((m) => parseInt(m[1]));
    return allNumbers.length ? Math.max(...allNumbers) : 1;
  });
  console.log(`Detected ${maxPage} page(s) to scrape`);

  // Scrape each page sequentially
  for (let pageNum = 1; pageNum <= maxPage; pageNum++) {
    const url = baseTemplate.replace("{page}", String(pageNum));
    console.log(`Scraping page ${pageNum}`);
    await page.goto(url, { waitUntil: "domcontentloaded" });
    const allPageCourses: unknown[] = [];

    // Click all links to expand
    const courseLinks = await page.$$(`a[href^="preview_course_nopop.php"]`);
    for (let i = 0; i < courseLinks.length; i++) {
      await courseLinks[i].click();
    }

    await page.waitForTimeout(8000); // wait for all to load

    // Extract all courses from page
    const courseData = await page.evaluate(() => {
      const tdSections = Array.from(document.querySelectorAll("td.coursepadding"));
      const results: unknown[] = [];

      for (const td of tdSections) {
        const divs = Array.from(td.querySelectorAll("div"));
        for (const div of divs) {
          const h3 = div.querySelector("h3");
          if (h3 && h3.textContent) {
            // Example: "CSE 101 - Computer Science Principles"
            const h3Text = h3.textContent.trim();
            const codeTitleMatch = h3Text.match(/^([A-Z]{2,4}\s*\d+)\s*[-–]\s*(.+)$/);
            if (!codeTitleMatch) continue;
            const code = codeTitleMatch[1].trim();
            const title = codeTitleMatch[2].trim();
            // Skip dummy courses (e.g., CSE 0)
            if (/\b0\b/.test(code)) continue;

            // Get description and other info from the div
            const divText = div.innerText.trim();
            const credits = divText.match(/(\d+(?:-\d+)?)\s*credits?/i)?.[1] ?? null;
            const prerequisites = divText.match(/Prerequisite\(s\):\s*([^\n]+)/i)?.[1]?.trim() ?? null;
            const preOrCore = divText.match(/Pre[- ]?or[- ]?Corequisite(?:s)?[:：]?\s*([^\n]+)/i)?.[1]?.trim() ?? null;
            const advisoryPrerequisites =
              divText.match(/Advisory\s*(?:Prereq|Preq)[:：]\s*([^\n]+)/i)?.[1]?.trim() ?? null;
            const corequisites = divText.match(/Corequisite\(s\):\s*([^\n]+)/i)?.[1]?.trim() ?? null;
            const antirequisites = divText.match(/Anti[-\s]?requisite[:：]\s*([^\n]+)/i)?.[1]?.trim() ?? null;

            // Extract SBC - stop before Graded or Repeatable keywords
            const sbcRaw =
              divText.match(/SBC:\s*([A-Z\+, ]+?)(?:\n|$|(?=\s*(?:Graded|Repeatable)))/i)?.[1]?.trim() ?? null;
            const sbcs = sbcRaw
              ? sbcRaw
                  .split(/[,+]/)
                  .map((s: string) => s.trim())
                  .filter(Boolean)
              : [];

            // Extract grading information
            const grading = divText.match(/Graded[:\s]*([^\n]+)/i)?.[1]?.trim() ?? null;

            // Extract repeatable information
            const repeatableMatch = divText.match(/Repeatable[:\s]*([^\n]*)/i);
            const repeatable = repeatableMatch ? repeatableMatch[1]?.trim() || "Yes" : null;

            const notes = divText.match(/Not for credit[^\n]+/i)?.[0]?.trim() ?? null;

            // Description: everything after <h3> and before credits/prereqs
            let description = divText;
            if (h3Text) {
              description = description.replace(h3Text, "").trim();
            }
            description = description
              .replace(/^\s*-+\s*/g, "")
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
              repeatable,
              notes,
            });
            break; // Only one course per td
          }
        }
      }

      return results;
    });

    // Push courses into allPageCourses
    if (courseData.length > 0) {
      // Add semesterId to each course object in Node context
      const courseDataArr = courseData as Record<string, unknown>[];
      const courseDataWithSemester = semesterId
        ? courseDataArr.map((course) => ({ ...course, semesterId }))
        : courseDataArr;
      allPageCourses.push(...courseDataWithSemester);
      console.log(`Page ${pageNum}: added ${courseDataWithSemester.length} courses`);
      allCourses.push(...allPageCourses);
    } else {
      console.log(`Page ${pageNum}: no courses found`);
    }

    // write intermediate results to disk (overwrite each time with additional pages)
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
