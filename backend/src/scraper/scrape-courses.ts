import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import yaml from "js-yaml"; // install with: pnpm add js-yaml && pnpm add -D @types/js-yaml

(async () => {
  const browser = await chromium.launch({ headless: false }); // set true later
  const page = await browser.newPage();

  const dataDir = path.join(process.cwd(), "data");
  const outputPath = path.join(dataDir, "courses-scraped.yaml");

  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);

  let allCourses: any[] = [];
  if (fs.existsSync(outputPath)) {
    try {
      const existingYaml = fs.readFileSync(outputPath, "utf-8");
      const parsed = yaml.load(existingYaml);
      if (Array.isArray(parsed)) {
        allCourses = parsed as any[];
      } else if (parsed) {
        allCourses = [parsed] as any[];
      } else {
        allCourses = [];
      }
    } catch {
      console.warn("⚠️ Couldn't parse existing YAML, starting fresh.");
    }
  }

  const baseUrl =
    "https://catalog.stonybrook.edu/search_advanced.php?cur_cat_oid=7&ecpage=1&cpage=1&ppage=1&pcpage=1&spage=1&tpage=1&search_database=Search&filter%5Bkeyword%5D=BIO&filter%5B3%5D=1&filter%5B31%5D=1";

  // If pages empty, then means page shouldnt exist so stop (not fixed number of pages)
  for (let pageNum = 1; pageNum <= 2; pageNum++) {
    const url = baseUrl.replace(/([?&]ecpage=)\d+/, `$1${pageNum}`);
    console.log(`🧭 Scraping page ${pageNum}`);
    await page.goto(url, { waitUntil: "domcontentloaded" });

    const courseLinks = await page.$$(`a[href^="preview_course_nopop.php"]`);
    const allPageCourses: any[] = [];

    // Click all links to expand
    for (let i = 0; i < courseLinks.length; i++) {
      await courseLinks[i].click();
    }
    await page.waitForTimeout(8000); // wait for all to load

    // Extract all courses once
    const courseData = await page.evaluate(() => {
      const tdSections = Array.from(document.querySelectorAll("td.coursepadding"));
      const results: any[] = [];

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
        const advisoryPrerequisite = text.match(/Advisory\s*(?:Prereq|Preq)[:：]\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        const corequisites = text.match(/Corequisite\(s\):\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        const antirequisite = text.match(/Anti[-\s]?requisite[:：]\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        const offered = text.match(/Offered:\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        const crosslisted = text.match(/offered\s+as\s+both\s+([^\.]+)\./i)?.[1]?.trim() ?? null;
        const repeatable = text.match(/Repeatable[:：]\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        // const dec = text.match(/DEC:\s*([A-Z]+)/i)?.[1] ?? null;
        const sbc = text.match(/SBC:\s*([A-Z\+, \n]+)/i)?.[1]?.trim() ?? null;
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
          advisoryPrerequisite,
          corequisites,
          antirequisite,
          offered,
          crosslisted,
          repeatable,
          sbc,
          grading,
          notes,
        });
      }

      return results;
    });

    if (courseData.length > 0) {
      allPageCourses.push(...courseData);
      console.log(`📘 Page ${pageNum}: added ${courseData.length} courses`);
    }

    allCourses.push(...allPageCourses);
    fs.writeFileSync(outputPath, yaml.dump(allCourses, { noRefs: true, indent: 2 }), "utf-8");
    console.log(`💾 Saved ${allCourses.length} total courses so far`);
  }

  await browser.close();
  console.log(`✅ Done! Final total: ${allCourses.length} courses saved to ${outputPath}`);
})();
