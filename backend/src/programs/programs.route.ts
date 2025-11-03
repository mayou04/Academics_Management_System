import express, { type Router, type Request, type Response } from "express";
import { getCourses } from "@/courses/course.repository";
import { ApiResponse, type SortItem } from "@app-types";
import { authenticate, requireRole } from "@/middleware/auth.middleware";

const programRouter = express.Router();

// Protect all program routes with authentication
programRouter.use(authenticate);

// should be much more specific meaning:
// declare major
// declare minor
// declare aoi

// idk about approvals though

/**
 * Program Declaration Routes (Student-facing)
POST /programs/major/declare - Declare a major

Body: { programCode, effectiveTerm? }
Validates 2-major limit, admission requirements, CEAS transfer rules
Creates a pending or approved declaration
POST /programs/minor/declare - Declare a minor

Body: { programCode, effectiveTerm? }
Validates 3-minor limit, admission requirements
Creates declaration
POST /programs/aoi/declare - Declare an area of interest

Body: { programCode }
Creates AOI declaration (no approval needed)
DELETE /programs/major/:programId/drop - Drop a major

Removes major declaration (may need advisor approval)
DELETE /programs/minor/:programId/drop - Drop a minor

Removes minor declaration
GET /programs/my-programs - Get current student's declared programs

Returns all majors, minors, AOIs for authenticated student
 */

// TODO: need to call the auth middleware for all these paths
// need to also know the role of the user a

// Declares a major but it should send who the student is
programRouter.post("/major/declare", async (req: Request, res: Response) => {
  try {
    const user = req.user!; // User is guaranteed to exist due to authenticate middleware

    // TODO: Implement major declaration logic
    // Access user._id, user.role, etc.

    return res.status(200).json(ApiResponse.success("Major declared successfully", { userId: user._id }));
  } catch (error) {
    return res.status(500).json(ApiResponse.fail("Failed to declare major", 500));
  }
});

export default programRouter;
