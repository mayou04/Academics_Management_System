// Third-party packages
import cors from "cors";
import express, { Router, type Express, type Request, type Response } from "express";
import path from "path";

// Utils / Middlewares
import { initMongoose, setupDatabase } from "@/db/db";
import errorHandler from "@/utils/errorHandler";
import {
  logger,
  requestFileLogger,
  requestConsoleLogger,
  captureResponseBody,
  addRequestId,
} from "@/utils/requestLogger";
import env from "@/utils/env";
import cookieParser from "cookie-parser";

// Routers
import healthRouter from "@/health/health.router";
import userRouter from "@/users/user.router";
import waiverRouter from "@/users/waiver.router";
import scheduleRouter from "@/schedule/schedule.router";
import importRouter from "@/import/import.router";
import authRouter from "@/auth/auth.router";
import scraperRouter from "@/scraper/scraper.router";
import courseSectionRouter from "@/course-sections/sections.router";
import courseRouter from "@/courses/course.router";
import dateRouter from "@/date/date.routes";
import programRouter from "@/programs/programs.router";
import advisorRouter from "@/advisor/advisor.route";
import holdRouter from "@/holds/hold.router";
import semesterRouter from "@/semester/semester.router";
import registrationRouter from "@/registration/registration.router";

const app: Express = express();
const router = Router(); // root router - routed under the BASE env var

// --- Middleware ---
app.use(cors());
app.set("trust proxy", true); // Trust reverse proxy (Nginx)

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use([captureResponseBody, requestFileLogger, requestConsoleLogger, addRequestId]);

await initMongoose();
await setupDatabase({
  users: [/*"default", "student_full_1",*/ "registrars"],
  rooms: ["room1", "room2"],
  academicCalendars: [1258, 1265],
  degrees: ["ams_degree", "bio_degree", "cse_degree", "pol_degree", "psy_degree", "graduation_requirements"],
  courses: [
    "ams",
    "arh",
    // "bio",
    "che",
    "chi",
    // "cse",
    "eco",
    "egl",
    "his",
    "phi",
    "phy",
    "pol",
    "psy",
    "soc",
    "spn",
    "wrt",
  ],
  courseSections: [
    {
      key: "fall2025",
      semesterId: 1258, // Fall 2025
      subjects: [/*"CSE", "BIO", */ "AMS", "ECO", "POL", "PSY"],
      replaceExisting: true,
    },
    {
      key: "spring2026",
      semesterId: 1265, // Spring 2026
      subjects: [/*"CSE", "BIO", */ "AMS", "ECO", "POL", "PSY"],
      replaceExisting: true,
    },
  ],
});

// --- Routes ---
const api = Router();
api.use("/health", healthRouter);
api.use("/users", userRouter);
api.use("/waivers", waiverRouter);
api.use("/schedule", scheduleRouter);
api.use("/import", importRouter);
api.use("/auth", authRouter);
api.use("/scraper", scraperRouter);
api.use("/course-sections", courseSectionRouter);
api.use("/courses", courseRouter);
api.use("/date", dateRouter);
api.use("/programs", programRouter);
api.use("/advisor", advisorRouter);
api.use("/holds", holdRouter);
api.use("/semesters", semesterRouter);
api.use("/registration", registrationRouter);
router.use("/api", api);
app.use(env.BASE_PATH, router);

const serveDir = path.isAbsolute(env.SERVE_DIR) ? env.SERVE_DIR : path.join(process.cwd(), env.SERVE_DIR);
const indexHtml = path.join(serveDir, "index.html");

router.use(express.static(serveDir));
router.get("/*splash", (_req: Request, res: Response) => {
  res.sendFile(indexHtml);
});

// error handling middleware - MUST be registered LAST
app.use(errorHandler());

// start server
const server = app.listen(env.PORT, env.HOST, () =>
  logger.info({ host: env.HOST, port: env.PORT, url: env.BASE_URL }, "server started"),
);

const shutdown = () => {
  server.close(() => logger.info("Server Stopped"));
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
