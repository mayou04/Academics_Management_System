import express, { type Request, type Response, type Router } from "express";
import {
  importUsers,
  importAcademicCalendar,
  importGraduationRequirements,
  importRooms,
} from "@/import/import.service";

const importRouter: Router = express.Router();

// Middleware to parse text/plain as raw text
importRouter.use(express.text({ type: "text/plain", limit: "10mb" }));

/**
 * Import users from YAML file
 * POST /api/import/users
 */
importRouter.post("/users", async (req: Request, res: Response) => {
  try {
    const yamlContent = req.body;

    if (!yamlContent || typeof yamlContent !== "string") {
      return res.status(400).send({
        success: false,
        message: "Invalid request: YAML content must be sent as text/plain",
        statusCode: 400,
      });
    }

    const serviceResponse = await importUsers(yamlContent);
    res.status(serviceResponse.statusCode).send(serviceResponse);
  } catch (error) {
    res.status(500).send({
      success: false,
      message: `Server error: ${error instanceof Error ? error.message : String(error)}`,
      statusCode: 500,
    });
  }
});

/**
 * Import academic calendar from YAML file
 * POST /api/import/academic-calendar
 */
importRouter.post("/academic-calendar", async (req: Request, res: Response) => {
  try {
    const yamlContent = req.body;

    if (!yamlContent || typeof yamlContent !== "string") {
      return res.status(400).send({
        success: false,
        message: "Invalid request: YAML content must be sent as text/plain",
        statusCode: 400,
      });
    }

    const serviceResponse = await importAcademicCalendar(yamlContent);
    res.status(serviceResponse.statusCode).send(serviceResponse);
  } catch (error) {
    res.status(500).send({
      success: false,
      message: `Server error: ${error instanceof Error ? error.message : String(error)}`,
      statusCode: 500,
    });
  }
});

/**
 * Import graduation requirements from YAML file
 * POST /api/import/graduation-requirements
 */
importRouter.post("/graduation-requirements", async (req: Request, res: Response) => {
  try {
    const yamlContent = req.body;

    if (!yamlContent || typeof yamlContent !== "string") {
      return res.status(400).send({
        success: false,
        message: "Invalid request: YAML content must be sent as text/plain",
        statusCode: 400,
      });
    }

    const serviceResponse = await importGraduationRequirements(yamlContent);
    res.status(serviceResponse.statusCode).send(serviceResponse);
  } catch (error) {
    res.status(500).send({
      success: false,
      message: `Server error: ${error instanceof Error ? error.message : String(error)}`,
      statusCode: 500,
    });
  }
});

/**
 * Import rooms from YAML file
 * POST /api/import/rooms
 */
importRouter.post("/rooms", async (req: Request, res: Response) => {
  try {
    const yamlContent = req.body;

    if (!yamlContent || typeof yamlContent !== "string") {
      return res.status(400).send({
        success: false,
        message: "Invalid request: YAML content must be sent as text/plain",
        statusCode: 400,
      });
    }

    const serviceResponse = await importRooms(yamlContent);
    res.status(serviceResponse.statusCode).send(serviceResponse);
  } catch (error) {
    res.status(500).send({
      success: false,
      message: `Server error: ${error instanceof Error ? error.message : String(error)}`,
      statusCode: 500,
    });
  }
});

export default importRouter;
