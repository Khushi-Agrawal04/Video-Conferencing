import mongoose, { Schema } from "mongoose";

const meetingSchema = new Schema(
    {
        meetingCode: { type: String, required: true, unique: true, index: true },
        title: { type: String, default: "RoomVerse Meeting" },
        host: {
            username: { type: String, required: true },
            name: { type: String },
            userId: { type: String }
        },
        user_id: { type: String }, // For backwards compatibility
        participants: [
            {
                username: { type: String },
                name: { type: String },
                socketId: { type: String },
                joinedAt: { type: Date, default: Date.now }
            }
        ],
        waitingRoom: { type: Boolean, default: false },
        status: { type: String, enum: ["active", "ended"], default: "active" },
        scheduledAt: { type: Date },
        isRecurring: { type: Boolean, default: false },
        date: { type: Date, default: Date.now }, // For backwards compatibility

        // AI Meeting Transcript & Summary
        transcript: [
            {
                speaker: { type: String, required: true },
                text: { type: String, required: true },
                timestamp: { type: Date, default: Date.now }
            }
        ],
        summary: {
            title: { type: String },
            overview: { type: String },
            keyPoints: [{ type: String }],
            decisions: [{ type: String }],
            actionItems: [
                {
                    task: { type: String },
                    owner: { type: String, default: "Unassigned" },
                    due: { type: String, default: null }
                }
            ],
            nextSteps: [{ type: String }]
        },
        summaryStatus: {
            type: String,
            enum: ["none", "pending", "ready", "failed"],
            default: "none"
        },
        summaryError: { type: String },
        recordedAt: { type: Date },
        recordedBy: { type: String }
    },
    { timestamps: true }
);

const Meeting = mongoose.model("Meeting", meetingSchema);

export { Meeting };
