import mongoose from "mongoose";
import { logger } from "@/utils/requestLogger";
import env from "@/utils/env";

let isConnected = false;

export async function connectDB() {
  if (isConnected) {
    logger.info("Using existing database connection");
    return;
  }

  try {
    const conn = await mongoose.connect(env.MONGODB_URI, {
      dbName: env.DB_NAME,
    });

    isConnected = true;
    logger.info(
      {
        host: conn.connection.host,
        name: conn.connection.name,
      },
      "MongoDB connected successfully",
    );

    // Connection event listeners
    mongoose.connection.on("error", (err) => {
      logger.error({ err }, "MongoDB connection error");
      isConnected = false;
    });

    mongoose.connection.on("disconnected", () => {
      logger.warn("MongoDB disconnected");
      isConnected = false;
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to connect to MongoDB");
    throw error;
  }
}

export async function disconnectDB() {
  if (!isConnected) {
    return;
  }

  try {
    await mongoose.disconnect();
    isConnected = false;
    logger.info("MongoDB disconnected");
  } catch (error) {
    logger.error({ err: error }, "Error disconnecting from MongoDB");
    throw error;
  }
}

export function isDBConnected(): boolean {
  return isConnected && mongoose.connection.readyState === 1;
}
