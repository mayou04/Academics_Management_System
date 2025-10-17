import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import YAML from "yaml";
import mongoose from "mongoose";
import { initMongoose } from "@/db/initMongoose";

// Minimal typed shape of parsed course objects returned from page.evaluate
type ScrapedCourse = {
  code?: string | null;
  title?: string | null;
  description?: string | null;
  credits?: string | number | null;
  prerequisites?: string | null;
  advisoryPrerequisite?: string | null;
  corequisites?: string | null;
  antirequisite?: string | null;
  offered?: string | null;
  crosslisted?: string | null;
  repeatable?: string | null;
  sbc?: string | null;
  grading?: string | null;
  notes?: string | null;
};

// Minimal shape for documents we insert into MongoDB
type MongoCourse = {
  _id: string;
  department?: string | null;
  number?: number | null;
  credits?: number | null;
  name?: string;
  description?: string;
  antirequisites?: string | null;
  prerequisites?: string | null;
  corequisites?: string | null;
  advisoryPrerequisites?: string | null;
  offered?: string | null;
  crosslisted?: string | null;
  repeatable?: string | null;
  grading?: string | null;
  notes?: string | null;
  term?: string | null;
  subject?: string | null;
};

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  // Accept term/subject from environment variables (for API-driven scraping)
  const term = process.env.TERM || "Fall 2025";
  const subject = process.env.SUBJECT || "";

  // Base URL: we use cpage for pagination and a default empty keyword
  // SUBJECT is used as the department/prefix filter (filter[27]) when provided.
  const deptFilter = subject ? encodeURIComponent(subject) : "-1";
  // Leave filter[keyword] empty for exact prefix filtering via filter[27]
  const keyword = "";
  const baseUrl = `https://catalog.stonybrook.edu/content.php?filter%5B27%5D=${deptFilter}&filter%5B29%5D=&filter%5Bcourse_type%5D=-1&filter%5Bkeyword%5D=${keyword}&filter%5B32%5D=1&filter%5Bcpage%5D=1&cur_cat_oid=7&expand=&navoid=225&search_database=Filter&filter%5Bexact_match%5D=1#acalog_template_course_filter`;

  let pageNum = 1;
  while (true) {
    // Replace the encoded filter[cpage] parameter used by content.php
    const url = baseUrl.replace(/(filter%5Bcpage%5D=)\d+/, `$1${pageNum}`);
    console.log(`🧭 Scraping page ${pageNum} — ${url}`);
    const resp = await page.goto(url, { waitUntil: "domcontentloaded" });

    // If navigation failed or returned a non-OK status, stop
    if (!resp || (resp.status && resp.status() >= 400)) {
      console.log(`No valid page at ${url} (status: ${resp ? resp.status() : "no response"}). Stopping.`);
      break;
    }

    // Quick existence check: if the page doesn't include any of the known
    // result selectors we'll assume there are no courses and stop.
    const hasResults = await page.evaluate(() => {
      if (document.querySelector('a[href^="preview_course_nopop.php"]')) return true;
      if (document.querySelector("td.coursepadding")) return true;
      if (document.querySelector(".courseblock")) return true;
      return false;
    });
    if (!hasResults) {
      console.log(`No result selectors found on page ${pageNum} — stopping.`);
      break;
    }

    const courseLinks = await page.$$(`a[href^="preview_course_nopop.php"]`);
    if (courseLinks.length === 0) {
      console.log(`No more courses found on page ${pageNum}. Stopping.`);
      break;
    }
    // Click each preview link to ensure any onsite preview content opens
    for (let i = 0; i < courseLinks.length; i++) {
      try {
        await courseLinks[i].click();
      } catch (e) {
        console.warn("Error clicking course link", e);
      }
    }
    await page.waitForTimeout(8000);

    // Some content.php pages render results as a table with preview links;
    // others render a set of `div.courseblock` elements. We'll try the table
    // approach first and fall back to parsing `.courseblock`.
    // (previous simple table-based extraction removed in favor of the
    // combined evaluator below)

    let courseData: ScrapedCourse[] = [];
    try {
      courseData = (await page.evaluate(() => {
        // Helper to parse a text block into course fields (shared logic)
        const parseFromText = (text: string) => {
          const cleaned = (text || "").trim();
          const titleMatch = cleaned.match(/^([A-Z]{2,4}\s*\d+)\s*[-–]\s*(.+?)\s*\n/);
          const code = titleMatch ? titleMatch[1].trim() : null;
          const title = titleMatch ? titleMatch[2].trim() : null;
          const credits = cleaned.match(/(\d+(?:-\d+)?)\s*credits?/i)?.[1] ?? null;
          const prerequisites = cleaned.match(/Prerequisite\(s\):\s*([^\n]+)/i)?.[1]?.trim() ?? null;
          const advisoryPrerequisite =
            cleaned.match(/Advisory\s*(?:Prereq|Preq)[:：]\s*([^\n]+)/i)?.[1]?.trim() ?? null;
          const corequisites = cleaned.match(/Corequisite\(s\):\s*([^\n]+)/i)?.[1]?.trim() ?? null;
          const antirequisite = cleaned.match(/Anti[-\s]?requisite[:：]\s*([^\n]+)/i)?.[1]?.trim() ?? null;
          const offered = cleaned.match(/Offered:\s*([^\n]+)/i)?.[1]?.trim() ?? null;
          const crosslisted = cleaned.match(/offered\s+as\s+both\s+([^\.]+)\./i)?.[1]?.trim() ?? null;
          const repeatable = cleaned.match(/Repeatable[:：]\s*([^\n]+)/i)?.[1]?.trim() ?? null;
          const sbc = cleaned.match(/SBC:\s*([A-Z\+, \n]+)/i)?.[1]?.trim() ?? null;
          const grading = cleaned.match(/Graded\s*([^\n]+)/i)?.[1]?.trim() ?? null;
          const notes = cleaned.match(/Not for credit[^\n]+/i)?.[0]?.trim() ?? null;
          const description = cleaned
            .replace(/^.*?\n/, "")
            .split(/(?:\d+\s*credits?|Prerequisite\(s\):)/i)[0]
            .trim();
          return {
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
          };
        };

        // Try: find first preview anchor and its containing table
        const previewAnchor = document.querySelector('a[href^="preview_course_nopop.php"]');
        if (previewAnchor) {
          const tbl = previewAnchor.closest("table") as HTMLTableElement | null;
          if (tbl) {
            const tdSections = Array.from(tbl.querySelectorAll("td.coursepadding"));
            if (tdSections.length > 0) {
              return tdSections.map((td) => {
                const divs = td.querySelectorAll("div");
                const infoDiv = divs[2] || divs[1] || divs[0];
                return parseFromText(infoDiv ? infoDiv.textContent || "" : "");
              });
            }
          }
        }

        // Fallback: some pages render course entries as `.courseblock` divs
        const blocks = Array.from(document.querySelectorAll(".courseblock"));
        if (blocks.length > 0) {
          return blocks.map((blk) => {
            // prefer the courseblocktitle + courseblockdesc structure
            const titleEl = blk.querySelector(".courseblocktitle");
            const descEl = blk.querySelector(".courseblockdesc");
            const text =
              ((titleEl ? titleEl.textContent : "") || "") + "\n" + ((descEl ? descEl.textContent : "") || "");
            return parseFromText(text);
          });
        }

        // If nothing matched, return empty array to signal end of results
        return [];
      })) as ScrapedCourse[];
    } catch (evalErr) {
      console.error("page.evaluate error", evalErr);
      try {
        const __filename = fileURLToPath(import.meta.url);
        const __dirname = path.dirname(__filename);
        const debugDir = path.resolve(__dirname, "../data/debug");
        if (!fs.existsSync(debugDir)) fs.mkdirSync(debugDir, { recursive: true });
        const dumpPath = path.join(
          debugDir,
          `page-${pageNum}-error-${new Date().toISOString().replace(/[:.]/g, "-")}.html`,
        );
        const html = await page.content();
        fs.writeFileSync(dumpPath, html, "utf8");
        console.log(`Saved page HTML to ${dumpPath}`);
      } catch (dumpErr) {
        console.error("Failed to save page HTML:", dumpErr);
      }
      break;
    }

    // Log parsed results but do NOT write to the database
    console.log(`Parsed ${courseData.length} course entries on page ${pageNum}`);
    for (const cRaw of courseData) {
      console.log("Course parsed:", cRaw);
    }

    // Pretty print the entire batch to help manual verification
    try {
      console.log("--- Parsed Course Batch (pretty) ---\n" + JSON.stringify(courseData, null, 2));
    } catch (jsonErr) {
      console.warn("Failed to print parsed batch as JSON:", jsonErr);
    }
    // Persist to YAML file for inspection, then upload to MongoDB
    try {
      // Resolve paths relative to project (backend/src/data)
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = path.dirname(__filename);
      const dataDir = path.resolve(__dirname, "../data");
      if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const deptName = deptFilter === "-1" ? "ALL" : deptFilter;
      const yamlName = `scraped-${deptName}-page-${pageNum}-${timestamp}.yaml`;
      const outPath = path.join(dataDir, yamlName);

      // Write raw parsed objects to YAML for inspection
      const yamlStr = YAML.stringify(courseData);
      fs.writeFileSync(outPath, yamlStr, "utf8");
      console.log(`Wrote parsed results to ${outPath}`);

      // Upload into MongoDB (use project's initMongoose to connect)
      await initMongoose();
      const db = mongoose.connection.db;
      if (!db) {
        console.error("MongoDB connection is not available after initMongoose()");
        await mongoose.disconnect();
        break;
      }
      const coll = db.collection("courses");

      for (const item of courseData) {
        // Build a Mongo document with sensible defaults
        const it = item as ScrapedCourse;
        const codeRaw = it.code || "";
        const codeId = codeRaw ? String(codeRaw).replace(/\s+/g, "") : `${deptName}-p${pageNum}`;
        const department = subject || (codeRaw ? String(codeRaw).split(/\s+/)[0] : deptName);
        const numberMatch = String(codeRaw).match(/(\d{3,4})/);
        const number = numberMatch ? Number(numberMatch[1]) : null;
        const creditsRaw = it.credits;
        const credits = creditsRaw ? Number(String(creditsRaw).split("-")[0]) : null;

        const doc: MongoCourse = {
          _id: codeId,
          department,
          number,
          credits,
          name: it.title || "",
          description: it.description || "",
          antirequisites: it.antirequisite || null,
          prerequisites: it.prerequisites || null,
          corequisites: it.corequisites || null,
          advisoryPrerequisites: it.advisoryPrerequisite || null,
          offered: it.offered || null,
          crosslisted: it.crosslisted || null,
          repeatable: it.repeatable || null,
          grading: it.grading || null,
          notes: it.notes || null,
          term: term,
          subject: subject || department,
        };

        try {
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore - small pragmatic cast: using collection as any for script upsert
          await (coll as any).updateOne({ _id: doc._id }, { $set: doc }, { upsert: true });
          console.log(`Upserted course ${String(doc._id)} into MongoDB`);
        } catch (upErr) {
          console.error(`Failed to upsert ${String(doc._id)}:`, upErr);
        }
      }
      // Close mongoose connection for this run
      await mongoose.disconnect();
      console.log("Disconnected from MongoDB after upsert.");
    } catch (err) {
      console.error("Error writing YAML or uploading to Mongo:", err);
    }

    pageNum++;
  }

  await browser.close();
  console.log(`✅ Done scraping for ${subject} ${term}`);
})();
