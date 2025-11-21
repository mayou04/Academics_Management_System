import { Router } from "express";
import { authenticate, requireRole } from "@/auth/auth.middleware";
import { fetchAdvisorRequests, handleRequestApproval } from "./advisor.service";
import { UserRole } from "@shared/user";

const router = Router();

/**
 * GET /api/advisor/requests
 * Get all pending program declaration requests for the authenticated advisor
 */
router.get("/requests", authenticate, requireRole(UserRole.AcademicAdvisor, UserRole.Registrar), async (req, res) => {
  try {
    const user = req.user as { _id: string };
    const advisorId = user._id.toString();
    const requests = await fetchAdvisorRequests(advisorId);
    res.json(requests);
  } catch (error) {
    console.error("Error fetching advisor requests:", error);
    res.status(500).json({ error: "Failed to fetch requests" });
  }
});

/**
 * POST /api/advisor/requests/:requestId/approve
 * Approve a program declaration request
 */
router.post(
  "/requests/:requestId/approve",
  authenticate,
  requireRole(UserRole.AcademicAdvisor, UserRole.Registrar),
  async (req, res) => {
    try {
      const { requestId } = req.params;
      const user = req.user as { _id: string };
      const advisorId = user._id.toString();

      await handleRequestApproval(requestId, "programDeclaration", advisorId, true);
      res.json({ success: true, message: "Request approved" });
    } catch (error) {
      console.error("Error approving request:", error);
      res.status(500).json({ error: "Failed to approve request" });
    }
  },
);

/**
 * POST /api/advisor/requests/:requestId/reject
 * Reject a program declaration request
 */
router.post(
  "/requests/:requestId/reject",
  authenticate,
  requireRole(UserRole.AcademicAdvisor, UserRole.Registrar),
  async (req, res) => {
    try {
      const { requestId } = req.params;
      const user = req.user as { _id: string };
      const advisorId = user._id.toString();

      await handleRequestApproval(requestId, "programDeclaration", advisorId, false);
      res.json({ success: true, message: "Request rejected" });
    } catch (error) {
      console.error("Error rejecting request:", error);
      res.status(500).json({ error: "Failed to reject request" });
    }
  },
);

export default router;
