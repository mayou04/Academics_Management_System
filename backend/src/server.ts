import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import pino from "pino";
import fs from "fs";
import path from "path";
import { healthCheckRouter } from "@/api/healthCheck/healthCheckRouter";
import { userRouter } from "@/api/user/userRouter";
import { openAPIRouter } from "@/api-docs/openAPIRouter";
import errorHandler from "@/common/middleware/errorHandler";
import requestLogger from "@/common/middleware/requestLogger";
// import { env } from "@/common/utils/envConfig";

// Ensure logs directory exists
const logsDir = path.resolve(__dirname, "../logs");
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Create a log file with the current timestamp
const logFile = path.join(
  logsDir,
  `${new Date().toISOString().replace(/[:.]/g, "-")}.log`
);

// Set up pino to log to both console and file
const logger = pino({
  level: "info",
  transport: {
    targets: [
      { target: "pino-pretty", options: { colorize: true }, level: "info" },
      { target: "pino/file", options: { destination: logFile }, level: "info" },
    ],
  },
});

const app: Express = express();
// Allow CORS from any origin (must be first middleware)
app.use(cors({ origin: '*', credentials: false }));

// Set the application to trust the reverse proxy
app.set("trust proxy", true);

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(helmet());

// Request logging
app.use(requestLogger);

// Routes
app.use("/health-check", healthCheckRouter);
app.use("/users", userRouter);

// Swagger UI
app.use(openAPIRouter);

// Error handlers
app.use(errorHandler());

export { app, logger };