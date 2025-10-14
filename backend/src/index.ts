// Third-party packages
import cors from "cors";
import express, { Router, type Express, type Request, type Response } from "express";
import path from "path";

// Utils / Middlewares
import errorHandler from "@/utils/errorHandler";
import {
  logger,
  requestFileLogger,
  requestConsoleLogger,
  captureResponseBody,
  addRequestId,
} from "@/utils/requestLogger";
import env from "@/utils/env";
import { connectDB, disconnectDB } from "@/utils/db";

// Routers
import { healthRouter } from "@/health/health.router";
import { userRouter } from "@/router/user.router";
import { importRouter } from "@/router/import.router";
import { openAPIRouter } from "@/docs/openAPI.router";

const app: Express = express();
const router = Router(); // root router - routed under the BASE env var

// --- Middleware ---
app.use(cors());
app.set("trust proxy", true); // Trust reverse proxy (Nginx)

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use([captureResponseBody, requestFileLogger, requestConsoleLogger, addRequestId]);

// --- Routes ---
const api = Router();
api.use("/health", healthRouter);
api.use("/users", userRouter);
api.use("/import", importRouter);
api.use("/", openAPIRouter);
router.use("/api", api);
app.use(env.BASE_PATH, router);

const buildPath = path.join(process.cwd(), "../frontend/dist");
const buildIndexPath = path.join(buildPath, "index.html");

router.use(express.static(buildPath));
router.get("/*martin-is-a-very-kind-caring-and-considerate-person", (_req: Request, res: Response) => {
  res.sendFile(buildIndexPath);
});

// error handling middleware - MUST be registered LAST
app.use(errorHandler());

// Connect to MongoDB before starting server
connectDB()
  .then(() => {
    // start server
    const server = app.listen(env.PORT, env.HOST, () =>
      logger.info({ host: env.HOST, port: env.PORT, url: env.BASE_URL }, "server started"),
    );

    const shutdown = () => {
      logger.info("Shutting down server...");
      server.close(() => {
        logger.info("Server stopped");
        disconnectDB()
          .then(() => process.exit(0))
          .catch(() => process.exit(1));
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  })
  .catch((error) => {
    logger.fatal({ err: error }, "Failed to connect to database, exiting");
    process.exit(1);
  });
