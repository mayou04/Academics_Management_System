import express, { type Router, type Request, type Response } from "express";
import mongoose from "mongoose";
import { validateRequest } from "@/utils/httpHandlers";
import { ImportRequestSchema } from "@/router/import.types";
import { ServiceResponse } from "@/utils/serviceResponse";
import {
  importUsers,
  importAcademicCalendar,
  importGraduationRequirements,
  importRooms,
} from "@/router/import.service";

export const importRouter: Router = express.Router();

// Get database statistics endpoint
importRouter.get("/stats", async (_req: Request, res: Response) => {
  try {
    const db = mongoose.connection.db;
    if (!db) {
      const serviceResponse = ServiceResponse.failure("Database not connected", { collections: [] }, 500);
      return res.status(serviceResponse.statusCode).send(serviceResponse);
    }

    const collections = await db.listCollections().toArray();
    const stats: Record<string, { count: number }> = {};

    for (const collection of collections) {
      const collectionName = collection.name;
      const count = await db.collection(collectionName).countDocuments();
      stats[collectionName] = { count };
    }

    const serviceResponse = ServiceResponse.success("Database statistics", {
      database: db.databaseName,
      collections: stats,
      totalCollections: collections.length,
    });

    res.status(serviceResponse.statusCode).send(serviceResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const serviceResponse = ServiceResponse.failure(`Failed to get stats: ${message}`, { collections: [] }, 500);
    res.status(serviceResponse.statusCode).send(serviceResponse);
  }
});

importRouter.post("/users", validateRequest(ImportRequestSchema), async (req: Request, res: Response) => {
  const { yamlContent } = req.body;
  const serviceResponse = await importUsers(yamlContent);
  res.status(serviceResponse.statusCode).send(serviceResponse);
});

importRouter.post("/academic-calendar", validateRequest(ImportRequestSchema), async (req: Request, res: Response) => {
  const { yamlContent } = req.body;
  const serviceResponse = await importAcademicCalendar(yamlContent);
  res.status(serviceResponse.statusCode).send(serviceResponse);
});

importRouter.post(
  "/graduation-requirements",
  validateRequest(ImportRequestSchema),
  async (req: Request, res: Response) => {
    const { yamlContent } = req.body;
    const serviceResponse = await importGraduationRequirements(yamlContent);
    res.status(serviceResponse.statusCode).send(serviceResponse);
  },
);

importRouter.post("/rooms", validateRequest(ImportRequestSchema), async (req: Request, res: Response) => {
  const { yamlContent } = req.body;
  const serviceResponse = await importRooms(yamlContent);
  res.status(serviceResponse.statusCode).send(serviceResponse);
});
