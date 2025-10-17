import express, { type Router, type Request, type Response } from "express";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { spawn, type SpawnOptions } from "child_process";

import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const scraperRouter: Router = express.Router();

const scrapeSchema = z.object({
  body: z.object({
    term: z.string().optional(),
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
  isScraping = true;
  const { term, subject } = req.body;
  const scriptPath = path.resolve(__dirname, "../scraper/scrape-courses.ts");
  const subjects = (subject || "")
    .split(",")
    .map((s: string) => s.trim())
    .filter(Boolean);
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
      let runnerArgs: string[] = ["--import=tsx", scriptPath];
      let spawnOptions: SpawnOptions = {
        env: { ...process.env, TERM: term || "Fall 2025", SUBJECT: subj },
        stdio: ["ignore", "pipe", "pipe"],
        cwd: backendDir,
      };

      // If node + --import=tsx isn't available (rare), fall back to local bin lookup
      try {
        // attempt to spawn node with import; if it fails synchronously we'll catch below
      } catch (e) {
        const localBin = path.resolve(__dirname, "../../../node_modules/.bin");
        const isWin = process.platform === "win32";
        const tsxName = isWin ? "tsx.cmd" : "tsx";
        const tsNodeName = isWin ? "ts-node.cmd" : "ts-node";
        const pnpmName = isWin ? "pnpm.cmd" : "pnpm";

        let candidate = path.join(localBin, tsxName);
        if (fs.existsSync(candidate)) {
          runnerCmd = candidate;
          runnerArgs = [scriptPath];
        } else if (fs.existsSync(path.join(localBin, tsNodeName))) {
          runnerCmd = path.join(localBin, tsNodeName);
          runnerArgs = [scriptPath];
        } else if (fs.existsSync(path.join(localBin, pnpmName))) {
          runnerCmd = path.join(localBin, pnpmName);
          runnerArgs = ["run", "scrape:courses", "--", "--term", term || "Fall 2025", "--subject", subj];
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
        resolve();
      });
    });

  // Run all subjects sequentially
  (async () => {
    for (const subj of subjects) {
      log += `\n==== Scraping subject: ${subj} ====\\n`;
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
