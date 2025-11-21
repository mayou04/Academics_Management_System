import { config } from "dotenv";
import { z } from "zod";
import pino from "pino";

const logger = pino();

// Parse NODE_ENV first (should be set by the shell rather than .env files)
const nodeEnvParse = z
  .enum(["development", "production", "test"])
  .default("development")
  .safeParse(process.env.NODE_ENV);
if (!nodeEnvParse.success) {
  logger.fatal({ err: nodeEnvParse.error.errors }, "failed to parse NODE_ENV");
  process.exit(1);
}

const NODE_ENV = nodeEnvParse.data;
const PROD = NODE_ENV === "production";
const DEV = !PROD;

// Parse .env files
const schema = z.object({
  HOST: z.string().ip().default("0.0.0.0"),
  PORT: z.coerce.number().int().positive().default(8050),
  BASE_URL: z.string().url().default("http://localhost:8050"),

  // frontend static serve
  SERVE_DIR: z.string(),

  LOG_DIR: z.string().default("logs"),
  FILE_LOGGING_ENABLED: z.coerce.boolean().default(true),

  DB_NAME: z.string().default("app-db"),
  DB_HOST: z.string().default("0.0.0.0"),
  DB_PORT: z.coerce.number().int().positive().default(27017),

  GOOGLE_CLIENT_ID: z.string(),
  JWT_SECRET: z.string(),
});

// NOTE: Do NOT use override=true to keep proper hierarchy
config({ path: `.env.${NODE_ENV}.local`, quiet: true });
config({ path: `.env.${NODE_ENV}`, quiet: true });
config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

const envParse = schema.safeParse(process.env);
if (!envParse.success) {
  logger.fatal({ err: envParse.error.errors }, "failed to parse .env files");
  process.exit(1);
}

// Post-process BASE_URL into its components
const baseUrl = new URL(envParse.data.BASE_URL);
const BASE_PROTOCOL = baseUrl.protocol;
const BASE_HOST = baseUrl.hostname;
const BASE_PORT = baseUrl.port;
const BASE_PATH = baseUrl.pathname;

export default {
  ...envParse.data,

  BASE_PROTOCOL,
  BASE_HOST,
  BASE_PORT,
  BASE_PATH,

  NODE_ENV,
  PROD,
  DEV,
};
