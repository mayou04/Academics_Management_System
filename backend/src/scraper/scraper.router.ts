import express, { type Router, type Request, type Response } from "express";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { spawn, type SpawnOptions } from "child_process";

import path from "path";
import fs from "fs";
import yaml from "js-yaml";
import { CourseModel } from "@/db/course.schema";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const scraperRouter: Router = express.Router();

const scrapeSchema = z.object({
  body: z.object({
    term: z.string(),
    subject: z.string().optional(),
  }),
  query: z.object({}),
  params: z.object({}),
});

let lastScrapeLog = "";
let isScraping = false;

scraperRouter.post("/scrape", validateRequest(scrapeSchema), async (req: Request, res: Response) => {
  console.log("[API] POST /scrape called", { body: req.body });
  if (isScraping) {
    console.log("[API] Scraper is already running");
    return res.status(409).json({ success: false, message: "Scraper is already running." });
  }

  const { term, subject } = req.body;
  // Prefer explicit request term (from UI POST body). Do not fall back to process.env.TERM.
  const termToUse = term;
  if (!termToUse) {
    console.error("[API] Missing term for scrape request");
    return res.status(400).json({ success: false, message: "term is required to run a scrape" });
  }

  // Check whether any of the requested subjects already have a catalog.
  const subjectsToCheck = (subject || "")
    .split(",")
    .map((s: string) => s.trim())
    .filter(Boolean);

  for (const subj of subjectsToCheck) {
    try {
      const exists = await CourseModel.exists({ department: subj, term: termToUse });
      if (exists) {
        console.log(`[API] Catalog already exists for subject=${subj} term=${termToUse}`);
        return res
          .status(409)
          .json({ success: false, message: `Catalog already exists for subject ${subj} in ${termToUse}` });
      }
    } catch (err) {
      console.error(`[API] Error checking existing catalog for ${subj}:`, err);
      return res.status(500).json({ success: false, message: `Error checking existing catalog for ${subj}` });
    }
  }

  // mark scraping in progress after checks
  isScraping = true;

  const subjects = subjectsToCheck;
  const scriptPath = path.resolve(__dirname, "../scraper/scrape-courses.ts");
  let log = "";

  // Helper to run one scrape
  const runScrape = (subj: string) =>
    new Promise<void>((resolve) => {
      console.log(`[API] Spawning ts-node.cmd for subject: ${subj}`);
      console.log(`[API] Script path: ${scriptPath}`);

      // Primary: run Node with the same import flag used by the dev script so ts files are handled
      const backendDir = path.resolve(__dirname, "../..");
      const nodeCmd = process.execPath; // path to node
      let runnerCmd = nodeCmd;
      // Pass subject and term as CLI flags to the script so the scraper reads only flags.
      let runnerArgs: string[] = ["--import=tsx", scriptPath, "--subject", subj, "--term", termToUse];
      let spawnOptions: SpawnOptions = {
        // Do not inject TERM in child env; router/flags are the source of truth.
        env: { ...process.env, SUBJECT: subj },
        stdio: ["ignore", "pipe", "pipe"],
        cwd: backendDir,
      };

      try {
        // attempt to spawn node with import; if it fails synchronously we'll catch below
      } catch (e) {
        // Fallback: prefer local tsx or ts-node if available and include CLI args
        const localBin = path.resolve(__dirname, "../../../node_modules/.bin");
        const isWin = process.platform === "win32";
        const tsxName = isWin ? "tsx.cmd" : "tsx";
        const tsNodeName = isWin ? "ts-node.cmd" : "ts-node";

        let candidate = path.join(localBin, tsxName);
        if (fs.existsSync(candidate)) {
          runnerCmd = candidate;
          runnerArgs = [scriptPath, "--subject", subj, "--term", termToUse];
        } else if (fs.existsSync(path.join(localBin, tsNodeName))) {
          runnerCmd = path.join(localBin, tsNodeName);
          runnerArgs = [scriptPath, "--subject", subj, "--term", termToUse];
        }
      }

      console.log(`[API] Spawning process: ${runnerCmd} ${runnerArgs.join(" ")}`);
      const proc = spawn(runnerCmd, runnerArgs, spawnOptions);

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
        log += `\n[${subj}] Process exited with code ${code}\n`;
        lastScrapeLog = log;
        console.log(`[API] [${subj}] Process exited with code ${code}`);

        // After the scraper process exits, read the YAML output and persist to DB
        (async () => {
          try {
            const backendDir = path.resolve(__dirname, "../..");
            const outputPath = path.join(backendDir, "data", "courses-scraped.yaml");
            if (fs.existsSync(outputPath)) {
              const file = fs.readFileSync(outputPath, "utf-8");
              const parsed: unknown = yaml.load(file);
              const courses: unknown[] = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
              if (courses.length > 0) {
                log += `\n[${subj}] Writing ${courses.length} courses to DB...\n`;
                lastScrapeLog = log;

                for (const c of courses as Record<string, unknown>[]) {
                  try {
                    // Normalize code (remove spaces) and split
                    const rawCode = String(c.code || "");
                    const norm = rawCode.replace(/\s+/g, "");
                    const m = norm.match(/^([A-Z]+)(\d+)$/i);
                    const codeStr = String(c.code || "");
                    const department = (m && m[1].toUpperCase()) || codeStr.split(" ")[0] || subj;
                    const number = m ? parseInt(m[2], 10) : parseInt(codeStr.replace(/[^0-9]/g, "")) || 0;
                    const credits = parseInt(String(c.credits || "").match(/\d+/)?.[0] || "0", 10);

                    // Upsert to avoid duplicates: use department + course number + term as unique key for catalog records
                    const filter = { department, number, term: termToUse };
                    const update = {
                      $set: {
                        // core catalog fields mapped to CourseSchema names
                        department,
                        number,
                        credits,
                        requisite: {},
                        sbcs: c.sbc
                          ? String(c.sbc)
                              .split(/[,+]/)
                              .map((s: string) => (s || "").trim())
                          : [],
                        name: c.title || norm,
                        description: c.description || "",
                        antirequisites: String(c.antirequisites || ""),
                        prerequisites: c.prerequisites || "",
                        corequisites: c.corequisites || "",
                        advisoryPrerequisites: String(c.advisoryPrerequisites || ""),
                        grading: c.grading || "",
                        notes: c.notes || "",
                        subject: subj,
                        term: termToUse,
                        // pre-or-corequisite raw text (matches schema field `preOrCorequisite`)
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
                log += `\n[${subj}] Writing complete.\n`;
                lastScrapeLog = log;
              } else {
                log += `\n[${subj}] No courses found in YAML to write.\n`;
                lastScrapeLog = log;
              }
            } else {
              log += `\n[${subj}] Output YAML not found at ${outputPath}\n`;
              lastScrapeLog = log;
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            log += `\n[${subj}] Error reading/writing scraped data: ${msg}\n`;
            lastScrapeLog = log;
            console.error(`[API] [${subj}] Error writing scraped data:`, err);
          } finally {
            resolve();
          }
        })();
      });
    });

  // Run all subjects sequentially
  (async () => {
    log += `Starting scrape for subjects: ${subjects} term: ${term}\n`;

    for (const subj of subjects) {
      log += `\n==== Scraping subject: ${subj} ====\n`;
      lastScrapeLog = log;
      console.log(`[API] Starting scrape for subject: ${subj}`);
      await runScrape(subj);
    }

    isScraping = false;
    lastScrapeLog = log + "\nAll subjects done.\n";
    console.log("[API] All subjects done.");
  })();
  res.json({ success: true, message: "Scraper started for subjects." });
});
scraperRouter.get("/scrape/log", (_req: Request, res: Response) => {
  res.json({ log: lastScrapeLog, running: isScraping });
});
