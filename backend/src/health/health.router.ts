import express, { type Request, type Response, type Router } from "express";
import mongoose from "mongoose";
import { ServiceResponse } from "@/utils/serviceResponse";
import { isDBConnected } from "@/utils/db";

export const healthRouter: Router = express.Router();

healthRouter.get("/", (_req: Request, res: Response) => {
  const dbConnected = isDBConnected();
  const dbState = mongoose.connection.readyState;
  const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];

  const serviceResponse = ServiceResponse.success("Service is healthy", {
    status: "ok",
    database: {
      connected: dbConnected,
      state: dbStates[dbState] || "unknown",
      name: mongoose.connection.name || "not connected",
      host: mongoose.connection.host || "not connected",
    },
    timestamp: new Date().toISOString(),
  });

  res.status(serviceResponse.statusCode).json(serviceResponse);
});
