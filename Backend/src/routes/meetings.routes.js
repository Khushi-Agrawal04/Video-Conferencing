import { Router } from "express";
import {
    createMeeting,
    getMeetingInfo,
    getUpcomingMeetings,
    scheduleMeeting,
    getMeetingSummary,
    regenerateMeetingSummary
} from "../controllers/meeting.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";

const router = Router();

// Create new instant meeting
router.post("/create", authenticateToken, createMeeting);

// Schedule future meeting
router.post("/schedule", authenticateToken, scheduleMeeting);

// Get upcoming scheduled meetings
router.get("/upcoming", authenticateToken, getUpcomingMeetings);

// Get meeting AI summary (host or participants)
router.get("/:code/summary", authenticateToken, getMeetingSummary);

// Regenerate meeting AI summary (host only)
router.post("/:code/summary", authenticateToken, regenerateMeetingSummary);

// Get meeting information (allows guests as well or authenticated users)
router.get("/:code", (req, res, next) => {
    if (req.headers.authorization) {
        return authenticateToken(req, res, next);
    }
    next();
}, getMeetingInfo);

export default router;

