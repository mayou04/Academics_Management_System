import express, { type Router, type Request, type Response } from "express";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { searchCourses } from "@/courses/course.repository";
import { CourseModel } from "@/db/course.schema";

export const courseRouter: Router = express.Router();

const searchSchema = z.object({
  query: z.object({
    subject: z.string().optional(),
    courseNumber: z.string().optional(),
    numberOperator: z.enum(["is", "contains", "gte", "lte"]).optional(),
    description: z.string().optional(),
    sbc: z.string().optional(),
    page: z.string().optional(),
    pageSize: z.string().optional(),
  }),
  // GET requests typically have no body; make body optional to avoid zod errors
  body: z.object({}).optional(),
  params: z.object({}),
});

courseRouter.get("/search", validateRequest(searchSchema), async (req: Request, res: Response) => {
  const { subject, courseNumber, numberOperator, description, sbc, page, pageSize } = req.query;
  const pageNum = page ? parseInt(String(page)) : 1;
  const sizeNum = pageSize ? parseInt(String(pageSize)) : undefined;
  const result = await searchCourses(
    {
      subject: subject as string,
      courseNumber: courseNumber as string,
      numberOperator: numberOperator as string,
      description: description as string,
      sbc: sbc as string,
    },
    pageNum,
    sizeNum,
  );
  res.status(result.statusCode).json(result);
});
