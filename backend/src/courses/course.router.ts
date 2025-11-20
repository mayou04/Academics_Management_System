import express, { type Router, type Request, type Response } from "express";
import { getCourses } from "@/courses/course.repository";
import { type SortItem } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";

const courseRouter: Router = express.Router();

courseRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { page, pageSize, search, sort, semesterId, ...filterParams } = req.query;

    // Handle semesterId filtering
    if (semesterId && typeof semesterId === "string") {
      filterParams.semesterId = semesterId;
    }

    // Parse sort
    let sortList: SortItem[] | undefined;
    if (typeof sort === "string" && sort) {
      sortList = sort.split(",").map((s: string): SortItem => {
        const [field, dir] = s.split(":");
        return {
          field: field.trim(),
          direction: dir === "desc" ? "desc" : "asc",
        };
      });
    }

    // Parse filters with operators
    const filter: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(filterParams)) {
      if (!value || typeof value !== "string") continue;

      const match = key.match(/^(.+)\[(.+)\]$/);
      if (match) {
        const [, field, op] = match;
        if (!filter[field]) filter[field] = {};
        (filter[field] as Record<string, unknown>)[op] = !isNaN(Number(value)) ? Number(value) : value;
      } else {
        filter[key] = !isNaN(Number(value)) ? Number(value) : value;
      }
    }

    const result = await getCourses({
      pagination: {
        page: page ? Number(page) : 1,
        pageSize: pageSize ? Number(pageSize) : 50,
        sortList,
      },
      filter: Object.keys(filter).length > 0 ? filter : undefined,
      search: typeof search === "string" ? search : undefined,
    });

    const response = ApiResponse.fromPaginated(result.total ? "Found courses" : "No courses found", result);

    res.status(response.statusCode).json(response);
  } catch (error) {
    console.error("Error fetching courses:", error);
    res.status(500).json(ApiResponse.fail("Internal server error", 500));
  }
});

export default courseRouter;
