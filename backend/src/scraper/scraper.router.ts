import path from "path";
import fs from "fs";
import yaml from "js-yaml";
import express, { type Router, type Request, type Response } from "express";
import { z } from "zod";
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import { CourseModel } from "@/db/course.schema";
import { detectSemesterFromPdfHeader } from "@/scraper/parser-pdfjs";
import { getSemesterId } from "@shared/semesterTerm";
import { validateRequest } from "@/utils/httpHandlers";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const scraperRouter: Router = express.Router();

// Schema for validating scrape requests
const scrapeSchema = z.object({
  body: z.object({
    term: z.string(),
    subject: z.string().optional(),
  }),
});

let lastScrapeLog = "";
let isScraping = false;

// Start a scraping job
scraperRouter.post("/scrape", validateRequest(scrapeSchema), async (req: Request, res: Response) => {
  console.log("[API] POST /scrape called", { body: req.body });
  if (isScraping) {
    console.log("[API] Scraper is already running");
    return res.status(409).json({ success: false, message: "Scraper is already running." });
  }

  const { term, subject } = req.body;
  let semesterId: number | undefined;
  let detectedLabel = "";
  try {
    // Detect semester from PDF header (simulate with a dummy buffer for now)
    // In real usage, you would pass the actual PDF buffer
    // For now, fallback to term string if PDF not available
    // TODO: Replace with actual PDF buffer from request if available
    const pdfPath = path.join(__dirname, "../../data/courses-scraped.pdf");
    if (fs.existsSync(pdfPath)) {
      const pdfBuffer = fs.readFileSync(pdfPath);
      const detected = await detectSemesterFromPdfHeader(pdfBuffer);
      semesterId = getSemesterId(detected.year, detected.term);
      detectedLabel = detected.label;
      console.log(`[API] Detected semester from PDF: ${detectedLabel} (semesterId=${semesterId})`);
    } else {
      // Fallback: try to parse term string
      const termParts = term.split(" ");
      if (termParts.length === 2) {
        const [termStr, yearStr] = termParts;
        semesterId = getSemesterId(yearStr, termStr);
        detectedLabel = term;
      } else {
        throw new Error("Could not detect semester from PDF or term string");
      }
    }
  } catch (err) {
    console.error("[API] Failed to detect semester from PDF or term string:", err);
    return res.status(400).json({ success: false, message: "Failed to detect semester from PDF or term string" });
  }

  if (!semesterId) {
    return res.status(400).json({ success: false, message: "semesterId could not be determined" });
  }

  // Check whether any of the requested subjects already have a catalog.
  const subjectsToCheck = (subject || "")
    .split(",")
    .map((s: string) => s.trim())
    .filter(Boolean);

  for (const subj of subjectsToCheck) {
    try {
      const exists = await CourseModel.exists({ department: subj, semesterId });
      if (exists) {
        console.log(`[API] Catalog already exists for subject=${subj} semesterId=${semesterId}`);
        return res
          .status(409)
          .json({ success: false, message: `Catalog already exists for subject ${subj} in semesterId ${semesterId}` });
      }
    } catch (err) {
      console.error(`[API] Error checking existing catalog for ${subj}:`, err);
      return res.status(500).json({ success: false, message: `Error checking existing catalog for ${subj}` });
    }
  }
  isScraping = true;

  const subjects = subjectsToCheck;

  const scriptPath = path.resolve(__dirname, "../scraper/scrape-courses.ts");
  let log = "";

  // Helper to run one scrape
  const runScrape = (subj: string) =>
    new Promise<void>((resolve) => {
      console.log(`[API] Spawning ts-node.cmd for subject: ${subj}`);

      const nodeCmd = process.execPath;
      let runnerCmd = nodeCmd;

      let runnerArgs: string[] = ["--import=tsx", scriptPath, "--subject", subj, "--semesterId", String(semesterId)];

      console.log(`[API] Spawning process: ${runnerCmd} ${runnerArgs.join(" ")}`);
      const proc = spawn(runnerCmd, runnerArgs);

      // Capture stdout and stderr
      if (proc.stdout) {
        proc.stdout.on("data", (data) => {
          log += data.toString();
          lastScrapeLog = log;
          console.log(`[API] [${subj}] stdout:`, data.toString());
        });
      }
      if (proc.stderr) {
        proc.stderr.on("data", (data) => {
          log += data.toString();
          lastScrapeLog = log;
          console.error(`[API] [${subj}] stderr:`, data.toString());
        });
      }
      proc.on("error", (err) => {
        log += `\n[${subj}] Process error: ${err}\n`;
        lastScrapeLog = log;
        console.error(`[API] [${subj}] spawn error:`, err);
        resolve();
      });
      proc.on("close", (code) => {
        log += `[${subj}] Process exited with code ${code}\n`;
        lastScrapeLog = log;
        console.log(`[API] [${subj}] Process exited with code ${code}`);

        (async () => {
          // After process exit, read the output YAML and persist to DB
          try {
            const backendDir = path.resolve(__dirname, "../..");
            const outputPath = path.join(backendDir, "data", "courses-scraped.yaml");
            if (fs.existsSync(outputPath)) {
              const file = fs.readFileSync(outputPath, "utf-8");
              const parsed: unknown = yaml.load(file);
              const courses: unknown[] = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
              if (courses.length > 0) {
                log += `\n[${subj}] Writing ${courses.length} courses to DB\n`;
                lastScrapeLog = log;

                for (const c of courses as Record<string, unknown>[]) {
                  try {
                    const rawCode = String(c.code || "");
                    const norm = rawCode.replace(/\s+/g, "");
                    const m = norm.match(/^([A-Z]+)(\d+)$/i);
                    const codeStr = String(c.code || "");
                    const department = (m && m[1].toUpperCase()) || codeStr.split(" ")[0] || subj;
                    const number = m ? parseInt(m[2], 10) : parseInt(codeStr.replace(/[^0-9]/g, "")) || 0;
                    const credits = parseInt(String(c.credits || "").match(/\d+/)?.[0] || "0", 10);

                    // Use sbcs array if present, fallback to c.sbc string
                    let sbcs: string[] = [];
                    if (Array.isArray(c.sbcs)) {
                      sbcs = c.sbcs.map((s: string) => s.trim()).filter(Boolean);
                    } else if (c.sbc) {
                      sbcs = String(c.sbc)
                        .split(/[,+]/)
                        .map((s: string) => (s || "").trim())
                        .filter(Boolean);
                    }

                    // TODO: update semesterId here; read from the pdf parser
                    // Upsert to avoid duplicates: use department + course number + term as unique key for catalog records
                    const filter = { department, number, semesterId };
                    const update = {
                      $set: {
                        // core catalog fields mapped to CourseSchema names
                        courseCode: department + number,
                        department,
                        number,
                        credits,
                        requisite: {},
                        sbcs,
                        name: c.title || norm,
                        description: c.description || "",
                        antirequisites: String(c.antirequisites || ""),
                        prerequisites: c.prerequisites || "",
                        corequisites: c.corequisites || "",
                        advisoryPrerequisites: String(c.advisoryPrerequisites || ""),
                        grading: c.grading || "",
                        notes: c.notes || "",
                        subject: subj,
                        semesterId,
                        preOrCorequisite: String(c.preOrCorequisite || c.preOrCore || ""),
                      },
                      $setOnInsert: { createdAt: new Date() },
                    };

                    await CourseModel.findOneAndUpdate(filter, update, {
                      upsert: true,
                      new: true,
                      setDefaultsOnInsert: true,
                    });
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    log += `\n[${subj}] Failed to persist course ${JSON.stringify(c.code)}: ${msg}\n`;
                    lastScrapeLog = log;
                    console.error(`[API] [${subj}] Error persisting course:`, err);
                  }
                }
                log += `[${subj}] Writing complete.\n`;
                lastScrapeLog = log;
              } else {
                log += `\n[${subj}] No courses found in YAML to write.`;
                lastScrapeLog = log;
              }
            } else {
              log += `\n[${subj}] Output YAML not found at ${outputPath}`;
              lastScrapeLog = log;
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            log += `\n[${subj}] Error reading/writing scraped data: ${msg}`;
            lastScrapeLog = log;
            console.error(`[API] [${subj}] Error writing scraped data:`, err);
          } finally {
            resolve();
          }
        })();
      });
    });

  (async () => {
    log += `Starting scrape for subjects: ${subjects} term: ${term}\n`;

    for (const subj of subjects) {
      log += `\n==== Scraping subject: ${subj} ====\n`;
      lastScrapeLog = log;
      console.log(`[API] Starting scrape for subject: ${subj}`);
      await runScrape(subj);
    }

    isScraping = false;
    lastScrapeLog = log + "\nAll subjects done.";
    console.log("[API] All subjects done.");
  })();
  res.json({ success: true, message: "Scraper started for subjects." });
});

scraperRouter.get("/scrape/log", (_req: Request, res: Response) => {
  res.json({ log: lastScrapeLog, running: isScraping });
});

export default scraperRouter;
