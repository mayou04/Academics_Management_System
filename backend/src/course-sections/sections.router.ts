import express, { type Router, type Request, type Response } from "express";
import { CourseSectionModel } from "@/db/models";
import { authenticate, optionalAuthenticate } from "@/auth/auth.middleware";
import {
  getCourseSections,
  getCourseSectionsGroupedByCourse,
  getCourseSectionsByClassNumbers,
} from "./sections.repository";
import { getSectionRoster, submitGrades, replaceIncompleteGrade, type GradeUpdate } from "./sections.service";

import { ApiResponse } from "@shared/apiResponse";
import { SortItem } from "@shared/apiRequest";

const courseSectionRouter: Router = express.Router();

const handleCourseSectionsRequest = async (req: Request, res: Response, grouped: boolean = false) => {
  try {
    const { page, pageSize, sort, semesterId, scopeFilter, ...filterParams } = req.query;

    // scopeFilter=true means apply advisor scope filtering (for roster search)
    // scopeFilter=false or undefined means no filtering (for course catalog browsing)
    const applyScopeFilter = scopeFilter === "true";

    // Always filter by semesterId directly on CourseSection documents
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

    let result, response;
    // TP: Claude Sonnet 4 - Pass authenticated user for academic advisor scope filtering
    // Only apply scope filter when scopeFilter=true (roster search mode)
    const userForFiltering = applyScopeFilter ? req.user : undefined;

    if (grouped) {
      result = await getCourseSectionsGroupedByCourse(
        {
          pagination: {
            page: page ? Number(page) : 1,
            pageSize: pageSize ? Number(pageSize) : 50,
            sortList,
          },
          filter: Object.keys(filter).length > 0 ? filter : undefined,
        },
        userForFiltering,
      );
      response = ApiResponse.fromPaginated(
        result.total ? "Found grouped course sections" : "No grouped course sections found",
        result,
      );
    } else {
      result = await getCourseSections(
        {
          pagination: {
            page: page ? Number(page) : 1,
            pageSize: pageSize ? Number(pageSize) : 50,
            sortList,
          },
          filter: Object.keys(filter).length > 0 ? filter : undefined,
        },
        userForFiltering,
      );
      response = ApiResponse.fromPaginated(result.total ? "Found course sections" : "No course sections found", result);
    }

    res.status(response.statusCode).json(response);
  } catch (error) {
    console.error(grouped ? "Error fetching grouped course sections:" : "Error fetching course sections:", error);
    res.status(500).json(ApiResponse.fail("Internal server error", 500));
  }
};

// TP: Claude Sonnet 4 - Use optional authentication for course browsing
// ALL users can browse ALL courses by default (scopeFilter not set)
// For roster search: pass ?scopeFilter=true to enforce advisor scope
// Academic advisor scope is enforced when:
// 1. Searching for sections in roster view (scopeFilter=true)
// 2. Viewing rosters (GET /roster/:classNbr)
// 3. Placing/removing holds (hold.router.ts)
courseSectionRouter.get("/", optionalAuthenticate, (req: Request, res: Response) =>
  handleCourseSectionsRequest(req, res, false),
);

courseSectionRouter.get("/grouped", optionalAuthenticate, (req: Request, res: Response) =>
  handleCourseSectionsRequest(req, res, true),
); /**
 * GET /api/course-sections/batch?classNumbers=123,456,789
 * Get multiple course sections by class numbers in a single request
 * Much faster than making individual requests for each section
 */
courseSectionRouter.get("/batch", async (req: Request, res: Response) => {
  try {
    const classNumbersParam = req.query.classNumbers;

    if (!classNumbersParam || typeof classNumbersParam !== "string") {
      res.status(400).json(ApiResponse.fail("classNumbers query parameter is required", 400));
      return;
    }

    const classNumbers = classNumbersParam
      .split(",")
      .map((num) => Number(num.trim()))
      .filter((num) => !isNaN(num));

    if (classNumbers.length === 0) {
      res.status(400).json(ApiResponse.fail("No valid class numbers provided", 400));
      return;
    }

    // Query all sections at once using the dedicated batch function
    const sections = await getCourseSectionsByClassNumbers(classNumbers);

    res.status(200).json(ApiResponse.success(`Found ${sections.length} course sections`, sections));
  } catch (error) {
    console.error("Error fetching batch course sections:", error);
    res.status(500).json(ApiResponse.fail("Internal server error", 500));
  }
});

/**
 * GET /api/course-sections/roster/:classNbr
 * Get the roster of students enrolled in a course section
 * Requires authentication - only accessible to instructors (for their classes), advisors (for their scope), and registrars
 */
courseSectionRouter.get("/roster/:classNbr", authenticate, async (req: Request, res: Response) => {
  try {
    const classNbr = Number(req.params.classNbr);
    const semesterId = req.query.semesterId ? Number(req.query.semesterId) : undefined;

    if (isNaN(classNbr)) {
      res.status(400).json(ApiResponse.fail("Invalid class number", 400));
      return;
    }

    // Pass authenticated user for authorization check
    const result = await getSectionRoster(classNbr, semesterId, req.user);
    res.status(result.statusCode).json(result);
  } catch (error) {
    console.error("Error in roster endpoint:", error);
    res.status(500).json(ApiResponse.fail("Internal server error", 500));
  }
});

/**
 * POST /api/course-sections/:classNbr/grades
 * Submit grades for students in a course section
 * Body: { grades: [{ gradeEntryId: string, newGrade: string }] }
 */
courseSectionRouter.post("/:classNbr/grades", async (req: Request, res: Response) => {
  try {
    const classNbr = Number(req.params.classNbr);
    const { grades } = req.body as { grades: GradeUpdate[] };

    if (isNaN(classNbr)) {
      res.status(400).json(ApiResponse.fail("Invalid class number", 400));
      return;
    }

    if (!grades || !Array.isArray(grades)) {
      res.status(400).json(ApiResponse.fail("Invalid request body: grades array required", 400));
      return;
    }

    // TODO: Get instructor ID from authenticated user session
    // For now, using placeholder
    const instructorId = "placeholder-instructor-id";

    const result = await submitGrades(classNbr, grades, instructorId);
    res.status(result.statusCode).json(result);
  } catch (error) {
    console.error("Error submitting grades:", error);
    res.status(500).json(ApiResponse.fail("Internal server error", 500));
  }
});

/**
 * PUT /api/grade-entries/:gradeEntryId/replace-incomplete
 * Replace an incomplete (I) grade with a final grade
 * Body: { newGrade: string }
 */
courseSectionRouter.put("/grade-entries/:gradeEntryId/replace-incomplete", async (req: Request, res: Response) => {
  try {
    const { gradeEntryId } = req.params;
    const { newGrade } = req.body as { newGrade: string };

    if (!newGrade || typeof newGrade !== "string") {
      res.status(400).json(ApiResponse.fail("Invalid request body: newGrade required", 400));
      return;
    }

    // TODO: Get instructor ID from authenticated user session
    const instructorId = "placeholder-instructor-id";

    const result = await replaceIncompleteGrade(gradeEntryId, newGrade, instructorId);
    res.status(result.statusCode).json(result);
  } catch (error) {
    console.error("Error replacing incomplete grade:", error);
    res.status(500).json(ApiResponse.fail("Internal server error", 500));
  }
});

/**
 * PUT /api/course-sections/:classNbr/capacity
 * Update the enrollment capacity for a course section
 * Body: { capacity: number }
 */
courseSectionRouter.put("/:classNbr/capacity", async (req: Request, res: Response) => {
  try {
    const classNbr = Number(req.params.classNbr);
    const { capacity } = req.body as { capacity: number };

    if (isNaN(classNbr)) {
      res.status(400).json(ApiResponse.fail("Invalid class number", 400));
      return;
    }

    if (typeof capacity !== "number" || capacity < 0) {
      res.status(400).json(ApiResponse.fail("Invalid capacity: must be a non-negative number", 400));
      return;
    }

    // TODO: Add authorization check - only registrars should be able to update capacity

    // Update the capacity
    const updatedSection = await CourseSectionModel.findOneAndUpdate(
      { classNumber: classNbr },
      { capacity },
      { new: true },
    ).lean();

    if (!updatedSection) {
      res.status(404).json(ApiResponse.fail("Course section not found", 404));
      return;
    }

    res.status(200).json(ApiResponse.success("Capacity updated successfully", { classNbr, capacity }));
  } catch (error) {
    console.error("Error updating capacity:", error);
    res.status(500).json(ApiResponse.fail("Internal server error", 500));
  }
});

export default courseSectionRouter;
