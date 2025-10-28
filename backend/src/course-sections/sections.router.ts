import express, { type Router, type Request, type Response } from "express";
import { getCourseSections, getCourseSectionsGroupedByCourse } from "@/course-sections/sections.repository";
import { ApiResponse, type SortItem } from "@app-types";

const courseSectionRouter: Router = express.Router();

const handleCourseSectionsRequest = async (req: Request, res: Response, grouped: boolean = false) => {
  try {
    const { page, pageSize, sort, ...filterParams } = req.query;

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

    let result, response;
    if (grouped) {
      result = await getCourseSectionsGroupedByCourse({
        pagination: {
          page: page ? Number(page) : 1,
          pageSize: pageSize ? Number(pageSize) : 50,
          sortList,
        },
        filter: Object.keys(filter).length > 0 ? filter : undefined,
      });
      response = ApiResponse.fromPaginated(
        result.total ? "Found grouped course sections" : "No grouped course sections found",
        result,
      );
    } else {
      result = await getCourseSections({
        pagination: {
          page: page ? Number(page) : 1,
          pageSize: pageSize ? Number(pageSize) : 50,
          sortList,
        },
        filter: Object.keys(filter).length > 0 ? filter : undefined,
      });
      response = ApiResponse.fromPaginated(result.total ? "Found course sections" : "No course sections found", result);
    }

    res.status(response.statusCode).json(response);
  } catch (error) {
    console.error(grouped ? "Error fetching grouped course sections:" : "Error fetching course sections:", error);
    res.status(500).json(ApiResponse.fail("Internal server error", 500));
  }
};

courseSectionRouter.get("/", (req: Request, res: Response) => handleCourseSectionsRequest(req, res, false));
courseSectionRouter.get("/grouped", (req: Request, res: Response) => handleCourseSectionsRequest(req, res, true));

export default courseSectionRouter;
