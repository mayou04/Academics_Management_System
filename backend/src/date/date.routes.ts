import { Router } from "express";
import dateService from "@/date/date.service";
import { DateMode } from "@shared/dateChange";

const router = Router();

/**
 * GET /api/date/settings
 * Get current date settings
 */
router.get("/settings", (_req, res) => {
  try {
    const mode = dateService.getMode();
    const currentDate = dateService.now();

    res.json({
      mode,
      currentDate: currentDate.toISOString(),
    });
  } catch (error) {
    console.error("Error getting date settings:", error);
    res.status(500).json({ error: "Failed to get date settings" });
  }
});

/**
 * POST /api/date/mode
 * Set date mode (real or manual)
 */
router.post("/mode", (req, res) => {
  try {
    const { mode } = req.body as { mode: DateMode };

    if (mode !== "real" && mode !== "manual") {
      return res.status(400).json({ error: "Invalid mode. Must be 'real' or 'manual'" });
    }

    if (mode === "real") {
      dateService.setReal();
    } else {
      dateService.setManual();
    }

    // update the date after changing mode
    dateService.updateDate();

    res.json({
      success: true,
      mode: dateService.getMode(),
      currentDate: dateService.now().toISOString(),
    });
  } catch (error) {
    console.error("Error setting date mode:", error);
    res.status(500).json({ error: "Failed to set date mode" });
  }
});

/**
 * POST /api/date/manual
 * Set manual date override
 */
router.post("/manual", (req, res) => {
  try {
    const { date } = req.body as { date: string };

    if (!date) {
      return res.status(400).json({ error: "Date is required" });
    }

    const parsedDate = new Date(date);
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({ error: "Invalid date format" });
    }

    dateService.updateDate(parsedDate);

    res.json({
      success: true,
      mode: dateService.getMode(),
      currentDate: dateService.now().toISOString(),
    });
  } catch (error) {
    console.error("Error setting manual date:", error);
    res.status(500).json({ error: "Failed to set manual date" });
  }
});

/**
 * DELETE /api/date/manual
 * Clear manual date override and return to real time
 */
router.delete("/manual", (_req, res) => {
  try {
    dateService.setReal();
    dateService.updateDate(); // Update to current real date

    res.json({
      success: true,
      mode: dateService.getMode(),
      currentDate: dateService.now().toISOString(),
    });
  } catch (error) {
    console.error("Error clearing manual date:", error);
    res.status(500).json({ error: "Failed to clear manual date" });
  }
});

export default router;
