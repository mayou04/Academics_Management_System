import express, { type Router, type Request, type Response } from "express";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { searchCourses } from "@/courses/course.repository";

export const courseRouter: Router = express.Router();

const searchSchema = z.object({
  query: z.object({
    subject: z.string().optional(),
    courseNumber: z.string().optional(),
    numberOperator: z.enum(["is", "contains", "gte", "lte"]).optional(),
    description: z.string().optional(),
    sbc: z.string().optional(),
  }),
  body: z.object({}),
  params: z.object({}),
});

courseRouter.get("/search", validateRequest(searchSchema), async (req: Request, res: Response) => {
  const { subject, courseNumber, numberOperator, description, sbc } = req.query;
  const result = await searchCourses({
    subject: subject as string,
    courseNumber: courseNumber as string,
    numberOperator: numberOperator as string,
    description: description as string,
    sbc: sbc as string,
  });
  res.status(result.statusCode).json(result);
});
