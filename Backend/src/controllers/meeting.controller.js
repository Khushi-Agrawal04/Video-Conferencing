import httpStatus from "http-status";
import { Meeting } from "../models/meeting.model.js";
import { generateMeetingCode } from "../utils/meetingId.js";

export const createMeeting = async (req, res) => {
    try {
        const { title, waitingRoom, scheduledAt, isRecurring, code } = req.body;
        const meetingCode = code || generateMeetingCode();

        const host = {
            username: req.user.username,
            name: req.user.name,
            userId: req.user._id.toString()
        };

        const newMeeting = new Meeting({
            meetingCode,
            title: title || "RoomVerse Meeting",
            host,
            user_id: req.user.username,
            waitingRoom: Boolean(waitingRoom),
            scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
            isRecurring: Boolean(isRecurring),
            status: "active"
        });

        await newMeeting.save();

        return res.status(httpStatus.CREATED).json({
            message: "Meeting created successfully",
            meeting: newMeeting
        });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Failed to create meeting: ${e.message || e}`
        });
    }
};

export const getMeetingInfo = async (req, res) => {
    try {
        const { code } = req.params;
        let meeting = await Meeting.findOne({ meetingCode: code });

        if (!meeting) {
            // Auto-create ad-hoc meeting record for caller if not found
            const hostUser = req.user ? {
                username: req.user.username,
                name: req.user.name,
                userId: req.user._id.toString()
            } : {
                username: "host",
                name: "Host User",
                userId: "guest"
            };

            meeting = new Meeting({
                meetingCode: code,
                title: "Instant Meeting",
                host: hostUser,
                user_id: hostUser.username,
                status: "active"
            });
            await meeting.save();
        }

        return res.status(httpStatus.OK).json({ meeting });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Error fetching meeting: ${e.message || e}`
        });
    }
};

export const getUpcomingMeetings = async (req, res) => {
    try {
        const username = req.user.username;
        const now = new Date();

        const upcoming = await Meeting.find({
            $or: [
                { "host.username": username },
                { "participants.username": username }
            ],
            scheduledAt: { $gte: now },
            status: "active"
        }).sort({ scheduledAt: 1 }).limit(10);

        return res.status(httpStatus.OK).json(upcoming);
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Error fetching upcoming meetings: ${e.message || e}`
        });
    }
};

export const scheduleMeeting = async (req, res) => {
    try {
        const { title, scheduledAt, isRecurring, waitingRoom } = req.body;

        if (!scheduledAt) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Scheduled time is required" });
        }

        const meetingCode = generateMeetingCode();
        const host = {
            username: req.user.username,
            name: req.user.name,
            userId: req.user._id.toString()
        };

        const meeting = new Meeting({
            meetingCode,
            title: title || "Scheduled Meeting",
            host,
            user_id: req.user.username,
            scheduledAt: new Date(scheduledAt),
            isRecurring: Boolean(isRecurring),
            waitingRoom: Boolean(waitingRoom),
            status: "active"
        });

        await meeting.save();

        return res.status(httpStatus.CREATED).json({
            message: "Meeting scheduled successfully",
            meeting
        });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Failed to schedule meeting: ${e.message || e}`
        });
    }
};

/**
 * Get meeting AI summary and status (Host or participants only)
 */
export const getMeetingSummary = async (req, res) => {
    try {
        const { code } = req.params;
        const username = req.user?.username;
        const userId = req.user?._id?.toString();

        const meeting = await Meeting.findOne({ meetingCode: code.toLowerCase() });
        if (!meeting) {
            return res.status(httpStatus.NOT_FOUND).json({ message: "Meeting not found" });
        }

        // Authorization check: User must be host or participant
        const isHost =
            (meeting.host?.username && meeting.host.username.toLowerCase() === username.toLowerCase()) ||
            (meeting.host?.userId && meeting.host.userId === userId) ||
            meeting.user_id === username;

        const isParticipant =
            meeting.participants &&
            meeting.participants.some((p) => p.username && p.username.toLowerCase() === username.toLowerCase());

        if (!isHost && !isParticipant) {
            return res.status(httpStatus.FORBIDDEN).json({
                message: "Access denied. Only the meeting host and participants can view this summary."
            });
        }

        return res.status(httpStatus.OK).json({
            meetingCode: meeting.meetingCode,
            title: meeting.title,
            summary: meeting.summary || null,
            summaryStatus: meeting.summaryStatus || "none",
            summaryError: meeting.summaryError || null,
            recordedAt: meeting.recordedAt || null,
            transcriptCount: meeting.transcript ? meeting.transcript.length : 0,
            isHost
        });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Error fetching meeting summary: ${e.message || e}`
        });
    }
};

/**
 * Regenerate AI summary from stored transcript (Host only)
 */
export const regenerateMeetingSummary = async (req, res) => {
    try {
        const { code } = req.params;
        const username = req.user?.username;
        const userId = req.user?._id?.toString();

        const meeting = await Meeting.findOne({ meetingCode: code.toLowerCase() });
        if (!meeting) {
            return res.status(httpStatus.NOT_FOUND).json({ message: "Meeting not found" });
        }

        const isHost =
            (meeting.host?.username && meeting.host.username.toLowerCase() === username.toLowerCase()) ||
            (meeting.host?.userId && meeting.host.userId === userId) ||
            meeting.user_id === username;

        if (!isHost) {
            return res.status(httpStatus.FORBIDDEN).json({
                message: "Only the meeting host can regenerate the AI summary."
            });
        }

        if (!meeting.transcript || meeting.transcript.length === 0) {
            return res.status(httpStatus.BAD_REQUEST).json({
                message: "No transcript available for this meeting to summarize."
            });
        }

        meeting.summaryStatus = "pending";
        meeting.summaryError = null;
        await meeting.save();

        const { generateSummary } = await import("../services/summary.service.js");

        try {
            const summary = await generateSummary(meeting.transcript, { meetingTitle: meeting.title });
            meeting.summary = summary;
            meeting.summaryStatus = "ready";
            await meeting.save();

            return res.status(httpStatus.OK).json({
                message: "Summary regenerated successfully",
                summary,
                summaryStatus: "ready"
            });
        } catch (err) {
            meeting.summaryStatus = "failed";
            meeting.summaryError = err.message || "Failed to generate summary";
            await meeting.save();

            return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
                message: `Failed to regenerate summary: ${err.message || err}`,
                summaryStatus: "failed"
            });
        }
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
            message: `Error in summary regeneration: ${e.message || e}`
        });
    }
};

