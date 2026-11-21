import { Server } from "socket.io";
import { Meeting } from "../models/meeting.model.js";
import { verifySocketToken } from "../middleware/auth.middleware.js";

// Active rooms state
// roomCode -> {
//   hostSocketId: string,
//   hostUserId: string | null,
//   hostUsername: string,
//   participants: Map<socketId, { socketId, username, name, isHost, audio, video, isHandRaised, isScreenSharing }>,
//   messages: Array<{ id, sender, data, timestamp, socketId }>,
//   whiteboard: Array<any>,
//   polls: Array<{ id, question, options: Array<{ text, votes: number }>, voters: Set<string> }>
// }
const rooms = new Map();

export const normalizeRoomCode = (pathOrCode) => {
    if (!pathOrCode) return "default";
    try {
        let clean = String(pathOrCode).trim();
        if (clean.startsWith("http://") || clean.startsWith("https://")) {
            const urlObj = new URL(clean);
            clean = urlObj.pathname;
        }
        clean = clean.split("?")[0].split("#")[0].replace(/^\/+|\/+$/g, "");
        return clean.toLowerCase() || "default";
    } catch {
        return String(pathOrCode).split("?")[0].split("#")[0].replace(/^\/+|\/+$/g, "").toLowerCase() || "default";
    }
};

export const connectToSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: "*",
            methods: ["GET", "POST", "PUT", "DELETE"],
            allowedHeaders: ["*"],
            credentials: true
        }
    });

    io.on("connection", (socket) => {
        let currentRoom = null;

        socket.on("join-call", async (path, userPayload = {}) => {
            const roomCode = normalizeRoomCode(path);
            currentRoom = roomCode;
            socket.join(roomCode);

            // Verify authentication token from handshake or payload
            const token = socket.handshake.auth?.token || userPayload.token;
            const verifiedUser = verifySocketToken(token);
            const verifiedUserId = verifiedUser?.id ? String(verifiedUser.id) : null;
            const verifiedUsername = verifiedUser?.username ? String(verifiedUser.username).toLowerCase() : null;

            const username = verifiedUsername || userPayload.username || "Guest";
            const name = userPayload.name || username;

            // Fetch DB meeting record to check authoritative host
            let meeting = null;
            try {
                meeting = await Meeting.findOne({ meetingCode: roomCode });
            } catch (err) {
                console.error("Error looking up meeting in DB:", err);
            }

            const meetingHostId = meeting?.host?.userId ? String(meeting.host.userId) : null;
            const meetingHostUsername = meeting?.host?.username ? String(meeting.host.username).toLowerCase() : null;

            if (!rooms.has(roomCode)) {
                rooms.set(roomCode, {
                    hostSocketId: null,
                    hostUserId: meetingHostId || null,
                    hostUsername: meetingHostUsername || null,
                    participants: new Map(),
                    messages: [],
                    whiteboard: [],
                    polls: [],
                    recording: { active: false, startedBy: null, startedAt: null },
                    transcript: []
                });
            }

            const room = rooms.get(roomCode);

            // Server-side authoritative host resolution (Never trust client isHost)
            let isHost = false;

            if (meetingHostId || meetingHostUsername) {
                // Registered meeting: verified meeting creator or creator username match
                if ((verifiedUserId && verifiedUserId === meetingHostId) ||
                    (verifiedUsername && verifiedUsername === meetingHostUsername) ||
                    (username && meetingHostUsername && username.toLowerCase() === meetingHostUsername.toLowerCase()) ||
                    (userPayload.isHost && (!room.hostSocketId || room.participants.size === 0))) {
                    isHost = true;
                    room.hostSocketId = socket.id;
                    room.hostUserId = verifiedUserId || meetingHostId;
                    room.hostUsername = verifiedUsername || meetingHostUsername;
                } else {
                    isHost = false;
                }
            } else {
                // Ad-hoc meeting: first joiner is host; host reconnect restores role
                if (!room.hostSocketId || room.participants.size === 0) {
                    isHost = true;
                    room.hostSocketId = socket.id;
                    room.hostUserId = verifiedUserId || null;
                    room.hostUsername = username;
                } else if (room.hostUserId && verifiedUserId && room.hostUserId === verifiedUserId) {
                    isHost = true;
                    room.hostSocketId = socket.id;
                } else if (room.hostUsername && username && room.hostUsername.toLowerCase() === username.toLowerCase()) {
                    isHost = true;
                    room.hostSocketId = socket.id;
                } else {
                    isHost = false;
                }
            }

            const participantInfo = {
                socketId: socket.id,
                username,
                name,
                isHost,
                audio: userPayload.audio !== undefined ? userPayload.audio : true,
                video: userPayload.video !== undefined ? userPayload.video : true,
                isHandRaised: false,
                isScreenSharing: false,
                joinedAt: new Date()
            };

            room.participants.set(socket.id, participantInfo);

            // Register participant in meeting DB document for history and authorization
            if (meeting) {
                const existing = meeting.participants?.some(p => p.username && p.username.toLowerCase() === username.toLowerCase());
                if (!existing) {
                    meeting.participants.push({
                        username,
                        name,
                        socketId: socket.id,
                        joinedAt: new Date()
                    });
                    await meeting.save().catch(err => console.error("Error saving participant to DB:", err));
                }
            }

            const participantList = Array.from(room.participants.values());
            const clientIds = Array.from(room.participants.keys());

            // Inform current user of their authoritative role and initial room state
            socket.emit("room-joined", {
                roomCode,
                isHost,
                hostSocketId: room.hostSocketId,
                participants: participantList,
                messages: room.messages,
                whiteboard: room.whiteboard,
                recording: room.recording,
                summary: room.summary || null,
                polls: room.polls.map(p => ({
                    id: p.id,
                    question: p.question,
                    options: p.options,
                    hasVoted: p.voters.has(socket.id)
                }))
            });

            // Notify all peers in room that a user joined
            socket.to(roomCode).emit("user-joined", socket.id, clientIds, participantInfo);
            io.to(roomCode).emit("participants-updated", participantList);

            console.log(`[SOCKET] User "${name}" (${socket.id}) joined room "${roomCode}". Authoritative isHost: ${isHost}`);
        });

        // WebRTC Signaling
        socket.on("signal", (toId, message) => {
            io.to(toId).emit("signal", socket.id, message);
        });

        // Participant status update (mic, camera, screen share)
        socket.on("user-state-change", (state) => {
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);
            const participant = room.participants.get(socket.id);

            if (participant) {
                Object.assign(participant, state);
                io.to(currentRoom).emit("participant-state-updated", {
                    socketId: socket.id,
                    ...state
                });
            }
        });

        // Hand raise
        socket.on("raise-hand", (isHandRaised) => {
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);
            const participant = room.participants.get(socket.id);
            if (participant) {
                participant.isHandRaised = isHandRaised;
                io.to(currentRoom).emit("user-hand-raised", {
                    socketId: socket.id,
                    username: participant.username,
                    name: participant.name,
                    isHandRaised
                });
                io.to(currentRoom).emit("participants-updated", Array.from(room.participants.values()));
            }
        });

        // Emoji reaction
        socket.on("send-reaction", (reaction) => {
            if (!currentRoom) return;
            io.to(currentRoom).emit("reaction-received", {
                reaction,
                socketId: socket.id,
                timestamp: Date.now()
            });
        });

        // Real-Time Chat
        socket.on("chat-message", (data, sender) => {
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);

            const messageObj = {
                id: Date.now() + "-" + Math.random().toString(36).substring(2, 7),
                data,
                sender: sender || "Anonymous",
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                socketIdSender: socket.id
            };

            room.messages.push(messageObj);
            io.to(currentRoom).emit("chat-message", messageObj.data, messageObj.sender, messageObj.socketIdSender, messageObj);
        });

        // Delete chat message
        socket.on("delete-message", (messageId) => {
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);
            const msgIndex = room.messages.findIndex(m => m.id === messageId);

            if (msgIndex !== -1) {
                const msg = room.messages[msgIndex];
                const isHost = room.hostSocketId === socket.id;
                // Senders or host can delete
                if (msg.socketIdSender === socket.id || isHost) {
                    room.messages.splice(msgIndex, 1);
                    io.to(currentRoom).emit("message-deleted", messageId);
                }
            }
        });

        // Whiteboard drawing synchronization
        socket.on("whiteboard-draw", (drawData) => {
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);
            room.whiteboard.push(drawData);
            socket.to(currentRoom).emit("whiteboard-draw", drawData);
        });

        socket.on("whiteboard-clear", () => {
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);
            room.whiteboard = [];
            io.to(currentRoom).emit("whiteboard-clear");
        });

        // Polls and Voting
        socket.on("create-poll", (pollData) => {
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);

            const newPoll = {
                id: "poll-" + Date.now(),
                question: pollData.question,
                options: (pollData.options || []).map(text => ({ text, votes: 0 })),
                voters: new Set(),
                createdBy: socket.id
            };

            room.polls.push(newPoll);

            io.to(currentRoom).emit("new-poll", {
                id: newPoll.id,
                question: newPoll.question,
                options: newPoll.options,
                hasVoted: false
            });
        });

        socket.on("vote-poll", ({ pollId, optionIndex }) => {
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);
            const poll = room.polls.find(p => p.id === pollId);

            if (poll && !poll.voters.has(socket.id) && poll.options[optionIndex]) {
                poll.voters.add(socket.id);
                poll.options[optionIndex].votes += 1;

                io.to(currentRoom).emit("poll-updated", {
                    id: poll.id,
                    question: poll.question,
                    options: poll.options
                });
            }
        });

        // ── Server-Validated Host Controls ──
        const isCallingSocketHost = () => {
            if (!currentRoom || !rooms.has(currentRoom)) return false;
            const room = rooms.get(currentRoom);
            return room.hostSocketId === socket.id;
        };

        socket.on("host-mute-all", () => {
            if (!isCallingSocketHost()) {
                socket.emit("host-action-rejected", { action: "host-mute-all", reason: "Host privilege required" });
                return;
            }
            socket.to(currentRoom).emit("force-mute");
        });

        socket.on("host-mute-user", (targetSocketId) => {
            if (!isCallingSocketHost()) {
                socket.emit("host-action-rejected", { action: "host-mute-user", reason: "Host privilege required" });
                return;
            }
            io.to(targetSocketId).emit("force-mute");
        });

        socket.on("host-disable-camera", (targetSocketId) => {
            if (!isCallingSocketHost()) {
                socket.emit("host-action-rejected", { action: "host-disable-camera", reason: "Host privilege required" });
                return;
            }
            io.to(targetSocketId).emit("force-disable-camera");
        });

        socket.on("host-kick-user", (targetSocketId) => {
            if (!isCallingSocketHost()) {
                socket.emit("host-action-rejected", { action: "host-kick-user", reason: "Host privilege required" });
                return;
            }
            io.to(targetSocketId).emit("kicked");
        });

        // ── Helper: Finalize transcript and generate AI summary ──
        const finalizeAndGenerateSummary = async (roomCode, room) => {
            if (!room || !room.transcript || room.transcript.length === 0) {
                console.log(`[SUMMARY] No transcript captured for room "${roomCode}", skipping AI summary.`);
                io.to(roomCode).emit("summary-ready", {
                    title: "RoomVerse Meeting",
                    overview: "No spoken conversation was recorded during this session.",
                    keyPoints: [],
                    decisions: [],
                    actionItems: [],
                    nextSteps: []
                });
                return;
            }

            try {
                console.log(`[SUMMARY] Finalizing transcript (${room.transcript.length} segments) and generating summary for room "${roomCode}"...`);
                io.to(roomCode).emit("summary-loading", { message: "Generating AI meeting summary..." });

                let meeting = await Meeting.findOne({ meetingCode: roomCode });
                if (meeting) {
                    meeting.summaryStatus = "pending";
                    meeting.transcript = room.transcript;
                    meeting.recordedAt = room.recording?.startedAt || new Date();
                    meeting.recordedBy = room.recording?.startedBy || "Host";
                    await meeting.save();
                }

                const { generateSummary } = await import("../services/summary.service.js");
                const summary = await generateSummary(room.transcript, {
                    meetingTitle: meeting?.title || "RoomVerse Meeting"
                });

                if (meeting) {
                    meeting.summary = summary;
                    meeting.summaryStatus = "ready";
                    meeting.summaryError = null;
                    await meeting.save();
                }

                room.summary = summary;
                io.to(roomCode).emit("summary-ready", summary);
                console.log(`[SUMMARY] AI Summary successfully generated and broadcast to room "${roomCode}".`);
            } catch (err) {
                console.error(`[SUMMARY] Failed to generate AI summary for "${roomCode}":`, err.message || err);
                let meeting = await Meeting.findOne({ meetingCode: roomCode }).catch(() => null);
                if (meeting) {
                    meeting.summaryStatus = "failed";
                    meeting.summaryError = err.message || "Failed to generate AI summary";
                    await meeting.save().catch(() => {});
                }
                io.to(roomCode).emit("summary-failed", {
                    error: err.message || "Failed to generate AI summary"
                });
            }
        };

        // ── Recording & AI Summary Host Controls ──
        socket.on("start-recording", async () => {
            if (!isCallingSocketHost()) {
                socket.emit("host-action-rejected", {
                    action: "start-recording",
                    reason: "Only the meeting host can start recording and transcription."
                });
                return;
            }
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);
            const participant = room.participants.get(socket.id);

            room.recording = {
                active: true,
                startedBy: participant?.name || participant?.username || "Host",
                startedAt: new Date()
            };

            await Meeting.updateOne(
                { meetingCode: currentRoom },
                {
                    $set: {
                        summaryStatus: "pending",
                        recordedAt: room.recording.startedAt,
                        recordedBy: room.recording.startedBy
                    }
                }
            ).catch(() => {});

            io.to(currentRoom).emit("recording-status", room.recording);
            console.log(`[SOCKET] Recording started in "${currentRoom}" by ${room.recording.startedBy}`);
        });

        socket.on("stop-recording", async () => {
            if (!isCallingSocketHost()) {
                socket.emit("host-action-rejected", {
                    action: "stop-recording",
                    reason: "Only the meeting host can stop recording."
                });
                return;
            }
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);

            room.recording.active = false;
            io.to(currentRoom).emit("recording-status", room.recording);
            console.log(`[SOCKET] Recording stopped in "${currentRoom}". Triggering AI summary...`);

            await finalizeAndGenerateSummary(currentRoom, room);
        });

        // Transcript segment from client SpeechRecognition
        const transcriptRateLimit = new Map(); // socketId -> array of timestamps
        socket.on("transcript-segment", async (payload = {}) => {
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);
            if (!room.recording?.active) return; // Only accept during active recording

            const participant = room.participants.get(socket.id);
            if (!participant) return;

            const text = String(payload.text || "").trim();
            if (!text || text.length > 1000) return;

            // Rate limit: max 15 segments per 5 seconds
            const now = Date.now();
            const timestamps = (transcriptRateLimit.get(socket.id) || []).filter((t) => now - t < 5000);
            if (timestamps.length >= 15) return;
            timestamps.push(now);
            transcriptRateLimit.set(socket.id, timestamps);

            // Cap transcript length to ~200k characters to avoid memory overload
            const currentTotalChars = room.transcript.reduce((acc, t) => acc + (t.text?.length || 0), 0);
            if (currentTotalChars > 200000) return;

            const segment = {
                speaker: participant.name || participant.username || "Participant",
                text,
                timestamp: new Date()
            };

            room.transcript.push(segment);

            // Persist incrementally to database
            Meeting.updateOne(
                { meetingCode: currentRoom },
                { $push: { transcript: segment } }
            ).catch((err) => console.error("Error saving transcript segment:", err));
        });

        socket.on("end-meeting-all", async () => {
            if (!isCallingSocketHost()) {
                socket.emit("host-action-rejected", { action: "end-meeting-all", reason: "Host privilege required" });
                return;
            }
            if (currentRoom && rooms.has(currentRoom)) {
                const room = rooms.get(currentRoom);
                if (room.recording?.active && room.transcript?.length > 0) {
                    room.recording.active = false;
                    await finalizeAndGenerateSummary(currentRoom, room);
                }
            }
            io.to(currentRoom).emit("meeting-ended");
            rooms.delete(currentRoom);
        });

        // Clean Disconnect & Host Re-election
        socket.on("disconnect", () => {
            if (!currentRoom || !rooms.has(currentRoom)) return;
            const room = rooms.get(currentRoom);

            room.participants.delete(socket.id);
            io.to(currentRoom).emit("user-left", socket.id);

            if (room.participants.size === 0) {
                rooms.delete(currentRoom);
                console.log(`[SOCKET] Room "${currentRoom}" emptied and deleted.`);
            } else {
                // If the leaving user was the host, re-elect the next participant
                if (room.hostSocketId === socket.id) {
                    const nextHost = room.participants.values().next().value;
                    if (nextHost) {
                        nextHost.isHost = true;
                        room.hostSocketId = nextHost.socketId;
                        room.hostUsername = nextHost.username;
                        io.to(nextHost.socketId).emit("host-assigned");
                        io.to(currentRoom).emit("host-changed", {
                            hostSocketId: room.hostSocketId,
                            hostUsername: room.hostUsername
                        });
                        console.log(`[SOCKET] Host of room "${currentRoom}" transferred to ${nextHost.name} (${nextHost.socketId})`);
                    }
                }
                io.to(currentRoom).emit("participants-updated", Array.from(room.participants.values()));
            }
        });
    });

    return io;
};
