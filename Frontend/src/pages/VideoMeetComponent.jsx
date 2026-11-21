import React, { useEffect, useRef, useState, useContext } from 'react';
import { io } from 'socket.io-client';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import IconButton from '@mui/material/IconButton';
import Badge from '@mui/material/Badge';
import Tooltip from '@mui/material/Tooltip';

// MUI Icons
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import CallEndIcon from '@mui/icons-material/CallEnd';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare';
import ChatIcon from '@mui/icons-material/Chat';
import PeopleIcon from '@mui/icons-material/People';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import ShareIcon from '@mui/icons-material/Share';
import SettingsIcon from '@mui/icons-material/Settings';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import PanToolIcon from '@mui/icons-material/PanTool';
import GridViewIcon from '@mui/icons-material/GridView';
import ViewSidebarIcon from '@mui/icons-material/ViewSidebar';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import StopCircleIcon from '@mui/icons-material/StopCircle';
import GestureIcon from '@mui/icons-material/Gesture';
import PollIcon from '@mui/icons-material/Poll';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import axios from 'axios';

import { AuthContext } from '../contexts/AuthContext';
import Whiteboard from '../components/Whiteboard';
import DeviceSettingsModal from '../components/DeviceSettingsModal';
import PollsModal from '../components/PollsModal';
import MeetingSummaryModal from '../components/MeetingSummaryModal';
import useSpeechTranscript from '../hooks/useSpeechTranscript';
import styles from '../styles/videoComponent.module.css';

const SERVER_URL = "http://localhost:8000";

const getIceServers = () => {
    const servers = [
        { urls: import.meta.env.VITE_STUN_URL || "stun:stun.l.google.com:19302" }
    ];
    if (import.meta.env.VITE_TURN_URL) {
        servers.push({
            urls: import.meta.env.VITE_TURN_URL,
            username: import.meta.env.VITE_TURN_USERNAME || "",
            credential: import.meta.env.VITE_TURN_CREDENTIAL || ""
        });
    }
    return servers;
};

const defaultPeerConfig = {
    iceServers: getIceServers()
};

export default function VideoMeetComponent() {
    const { url } = useParams();
    const [searchParams] = useSearchParams();
    const isCreated = searchParams.get('created') === 'true';

    const { user } = useContext(AuthContext);
    const navigate = useNavigate();

    // Meeting & Socket Refs
    const socketRef = useRef(null);
    const socketIdRef = useRef("");
    const peerConnectionsRef = useRef(new Map()); // socketId -> RTCPeerConnection
    const localStreamRef = useRef(null);
    const screenStreamRef = useRef(null);
    const localVideoRef = useRef(null);
    const inCallVideoRef = useRef(null);
    const messagesEndRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const recordedChunksRef = useRef([]);

    // Lobby / Connect state
    const [askForUsername, setAskForUsername] = useState(true);
    const [username, setUsername] = useState(user?.name || user?.username || "");
    const [isHost, setIsHost] = useState(false);

    // Media states
    const [videoEnabled, setVideoEnabled] = useState(true);
    const [audioEnabled, setAudioEnabled] = useState(true);
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [screenSharerName, setScreenSharerName] = useState("");

    // Devices & Mobile
    const [selectedAudioDevice, setSelectedAudioDevice] = useState("");
    const [selectedVideoDevice, setSelectedVideoDevice] = useState("");
    const [selectedAudioOutputDevice, setSelectedAudioOutputDevice] = useState("");
    const [isFrontCamera, setIsFrontCamera] = useState(true);
    const [showDeviceSettings, setShowDeviceSettings] = useState(false);

    // Participants & Video Streams
    const [participants, setParticipants] = useState([]);
    const [videos, setVideos] = useState([]); // Array of { socketId, stream, username, name, audio, video, isHandRaised }
    const [pinnedSocketId, setPinnedSocketId] = useState(null);
    const [layoutMode, setLayoutMode] = useState("grid"); // 'grid' | 'speaker'

    // Controls & Modals
    const [activeSidebar, setActiveSidebar] = useState(null); // 'chat' | 'participants' | null
    const [showWhiteboard, setShowWhiteboard] = useState(false);
    const [showPolls, setShowPolls] = useState(false);
    const [polls, setPolls] = useState([]);
    const [isHandRaised, setIsHandRaised] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [toastMessage, setToastMessage] = useState("");
    const [floatingReaction, setFloatingReaction] = useState(null);
    const [showLeaveDialog, setShowLeaveDialog] = useState(false);

    // AI Meeting Summary State
    const [summaryModalOpen, setSummaryModalOpen] = useState(false);
    const [meetingSummary, setMeetingSummary] = useState(null);
    const [summaryStatus, setSummaryStatus] = useState("none"); // "none" | "loading" | "ready" | "failed"
    const [summaryError, setSummaryError] = useState("");
    const [recordingNotice, setRecordingNotice] = useState("");

    // Live speech transcription hook
    useSpeechTranscript({
        isRecording,
        audioEnabled,
        socket: socketRef.current,
        lang: "en-US",
        onUnsupported: () => {
            showToast("Speech recognition is not supported in this browser. Video recording continues without live transcript.");
        }
    });

    // Live Meeting Timer
    const [meetingDuration, setMeetingDuration] = useState(0);

    // Chat
    const [messages, setMessages] = useState([]);
    const [inputMessage, setInputMessage] = useState("");
    const [unreadMessages, setUnreadMessages] = useState(0);

    const showToast = (msg) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(""), 3000);
    };

    // Auto-scroll chat to latest
    useEffect(() => {
        if (activeSidebar === 'chat') {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
            setUnreadMessages(0);
        }
    }, [messages, activeSidebar]);

    // Meeting duration timer
    useEffect(() => {
        if (askForUsername) return;
        const interval = setInterval(() => {
            setMeetingDuration((prev) => prev + 1);
        }, 1000);
        return () => clearInterval(interval);
    }, [askForUsername]);

    const formatDuration = (seconds) => {
        const hrs = Math.floor(seconds / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        if (hrs > 0) {
            return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    // 1. Initial media acquisition (Lobby setup)
    const initLocalMedia = async (audioSource, videoSource, facing = "user") => {
        try {
            if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach(t => t.stop());
            }

            const constraints = {
                audio: audioSource ? { deviceId: { exact: audioSource } } : {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                },
                video: videoSource ? { deviceId: { exact: videoSource } } : {
                    facingMode: facing,
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                }
            };

            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            localStreamRef.current = stream;

            if (localVideoRef.current) {
                localVideoRef.current.srcObject = stream;
            }

            return stream;
        } catch (err) {
            console.error("getUserMedia error:", err);
            showToast("Camera/Microphone permission denied or device not found.");
            return null;
        }
    };

    useEffect(() => {
        initLocalMedia(selectedAudioDevice, selectedVideoDevice, isFrontCamera ? "user" : "environment");
    }, []);

    // Re-attach local stream whenever switching from lobby to in-call
    useEffect(() => {
        if (localVideoRef.current && localStreamRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
        }
    }, [askForUsername]);

    // 2. Connect to Meeting Room
    const handleConnect = async () => {
        if (!username.trim()) return;
        setAskForUsername(false);

        // Ensure stream is active
        if (!localStreamRef.current) {
            await initLocalMedia(selectedAudioDevice, selectedVideoDevice, isFrontCamera ? "user" : "environment");
        }

        // Host video will be added when the socket connects (see socket.on('connect') handler).

        connectSocket();
    };

    const createPeerConnection = (targetSocketId) => {
        if (peerConnectionsRef.current.has(targetSocketId)) {
            return peerConnectionsRef.current.get(targetSocketId);
        }

        const pc = new RTCPeerConnection(defaultPeerConfig);

        // Add local tracks
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((track) => {
                pc.addTrack(track, localStreamRef.current);
            });
        }

        // ICE candidate
        pc.onicecandidate = (event) => {
            if (event.candidate && socketRef.current) {
                socketRef.current.emit("signal", targetSocketId, JSON.stringify({ ice: event.candidate }));
            }
        };

        // Remote track received
        pc.ontrack = (event) => {
            const remoteStream = event.streams[0];
            setVideos((prevVideos) => {
                const existing = prevVideos.find((v) => v.socketId === targetSocketId);
                if (existing) {
                    return prevVideos.map((v) =>
                        v.socketId === targetSocketId ? { ...v, stream: remoteStream } : v
                    );
                } else {
                    return [
                        ...prevVideos,
                        {
                            socketId: targetSocketId,
                            stream: remoteStream,
                            username: "Participant",
                            audio: true,
                            video: true
                        }
                    ];
                }
            });
        };

        // ICE Connection State Monitoring (auto reconnect on failure)
        pc.oniceconnectionstatechange = () => {
            if (pc.iceConnectionState === "failed") {
                console.warn(`ICE failed for peer ${targetSocketId}, attempting restart`);
                pc.restartIce();
            }
        };

        peerConnectionsRef.current.set(targetSocketId, pc);
        return pc;
    };

    const handleSignal = async (fromId, signalStr) => {
        try {
            const signal = JSON.parse(signalStr);
            let pc = peerConnectionsRef.current.get(fromId);
            if (!pc) {
                pc = createPeerConnection(fromId);
            }

            if (signal.sdp) {
                await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
                if (signal.sdp.type === "offer") {
                    const answer = await pc.createAnswer();
                    await pc.setLocalDescription(answer);
                    socketRef.current.emit("signal", fromId, JSON.stringify({ sdp: pc.localDescription }));
                }
            } else if (signal.ice) {
                await pc.addIceCandidate(new RTCIceCandidate(signal.ice));
            }
        } catch (e) {
            console.error("Error handling signal from", fromId, e);
        }
    };

    const connectSocket = () => {
        if (socketRef.current) return;

        const token = localStorage.getItem("token");
        const socket = io(SERVER_URL, {
            transports: ["websocket", "polling"],
            secure: false,
            auth: { token }
        });
        socketRef.current = socket;

        socket.on("connect", () => {
            socketIdRef.current = socket.id;

            // Join room with authentication token and user preferences
            socket.emit("join-call", url, {
                username: username.trim(),
                name: username.trim(),
                token,
                isHost: isCreated,
                audio: audioEnabled,
                video: videoEnabled
            });
        });

        socket.on("room-joined", (data) => {
            setIsHost(data.isHost);
            setParticipants(data.participants || []);
            setMessages(data.messages || []);
            setPolls(data.polls || []);
            if (data.recording?.active) {
                setIsRecording(true);
                setRecordingNotice(`Recording in progress by ${data.recording.startedBy || "Host"}`);
            }
            if (data.summary) {
                setMeetingSummary(data.summary);
                setSummaryStatus("ready");
            }
            showToast(data.isHost ? "You are the meeting host." : "Joined meeting.");
        });

        socket.on("recording-status", (data) => {
            setIsRecording(data.active);
            if (data.active) {
                setRecordingNotice(`Recording in progress by ${data.startedBy || "Host"}`);
                showToast(`🔴 Meeting is being recorded and transcribed by ${data.startedBy || "Host"}`);
            } else {
                setRecordingNotice("");
                showToast("Recording stopped. Generating AI meeting summary...");
            }
        });

        socket.on("summary-loading", () => {
            setSummaryStatus("loading");
            setSummaryModalOpen(true);
        });

        socket.on("summary-ready", (summaryData) => {
            setMeetingSummary(summaryData);
            setSummaryStatus("ready");
            setSummaryModalOpen(true);
            showToast("✨ AI Meeting Summary is ready!");
        });

        socket.on("summary-failed", (errData) => {
            setSummaryStatus("failed");
            setSummaryError(errData.error || "Failed to generate AI summary");
            showToast("⚠️ Could not generate AI summary.");
        });

        socket.on("host-action-rejected", (data) => {
            showToast(`⚠️ ${data.reason || "Action rejected"}`);
        });

        socket.on("signal", (fromId, message) => {
            handleSignal(fromId, message);
        });

        socket.on("user-joined", async (newSocketId, allClientIds, participantInfo) => {
            // Prevent adding self as a participant (host) again
            if (newSocketId === socket.id) return;

            showToast(`${participantInfo?.name || "A participant"} joined.`);

            // Initiator creates offer
            const pc = createPeerConnection(newSocketId);
            try {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                socket.emit("signal", newSocketId, JSON.stringify({ sdp: pc.localDescription }));
            } catch (err) {
                console.error("Error creating WebRTC offer:", err);
            }
        });

        socket.on("user-left", (leavingId) => {
            const leavingUser = participants.find(p => p.socketId === leavingId);
            if (leavingUser) {
                showToast(`${leavingUser.name} left the meeting.`);
            }

            // Close and cleanup RTCPeerConnection
            if (peerConnectionsRef.current.has(leavingId)) {
                peerConnectionsRef.current.get(leavingId).close();
                peerConnectionsRef.current.delete(leavingId);
            }

            setVideos((prev) => prev.filter((v) => v.socketId !== leavingId));
            if (pinnedSocketId === leavingId) setPinnedSocketId(null);
        });

        socket.on("participants-updated", (updatedList) => {
            setParticipants(updatedList);
        });

        socket.on("participant-state-updated", (state) => {
            setVideos((prev) =>
                prev.map((v) => (v.socketId === state.socketId ? { ...v, ...state } : v))
            );
        });

        socket.on("chat-message", (data, sender, senderSocketId, fullMsg) => {
            setMessages((prev) => [...prev, fullMsg || { sender, data, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), id: Date.now().toString() }]);
            if (activeSidebar !== 'chat') {
                setUnreadMessages((count) => count + 1);
            }
        });

        socket.on("message-deleted", (msgId) => {
            setMessages((prev) => prev.filter(m => m.id !== msgId));
        });

        socket.on("reaction-received", ({ reaction }) => {
            setFloatingReaction(reaction);
            setTimeout(() => setFloatingReaction(null), 2000);
        });

        socket.on("user-hand-raised", ({ name, isHandRaised }) => {
            if (isHandRaised) {
                showToast(`✋ ${name} raised their hand.`);
            }
        });

        socket.on("new-poll", (poll) => {
            setPolls((prev) => [...prev, poll]);
            showToast("📊 A new poll has been launched!");
        });

        socket.on("poll-updated", (updatedPoll) => {
            setPolls((prev) => prev.map(p => p.id === updatedPoll.id ? { ...p, ...updatedPoll } : p));
        });

        socket.on("host-assigned", () => {
            setIsHost(true);
            showToast("⭐ You are now the meeting host.");
        });

        socket.on("force-mute", () => {
            if (localStreamRef.current) {
                const audioTrack = localStreamRef.current.getAudioTracks()[0];
                if (audioTrack) audioTrack.enabled = false;
            }
            setAudioEnabled(false);
            showToast("The host muted your microphone.");
        });

        socket.on("force-disable-camera", () => {
            if (localStreamRef.current) {
                const videoTrack = localStreamRef.current.getVideoTracks()[0];
                if (videoTrack) videoTrack.enabled = false;
            }
            setVideoEnabled(false);
            showToast("The host turned off your camera.");
        });

        socket.on("kicked", () => {
            alert("You have been removed from the meeting by the host.");
            handleExitCleanup();
            navigate('/home');
        });

        socket.on("meeting-ended", () => {
            alert("The host has ended the meeting for all participants.");
            handleExitCleanup();
            navigate('/home');
        });
    };

    // 3. Media Controls (Clean track toggle without stream destruction)
    const toggleAudio = () => {
        if (!localStreamRef.current) return;
        const audioTrack = localStreamRef.current.getAudioTracks()[0];
        if (audioTrack) {
            audioTrack.enabled = !audioEnabled;
            setAudioEnabled(audioTrack.enabled);

            if (socketRef.current) {
                socketRef.current.emit("user-state-change", { audio: audioTrack.enabled });
            }
        }
    };

    const toggleVideo = () => {
        if (!localStreamRef.current) return;
        const videoTrack = localStreamRef.current.getVideoTracks()[0];
        if (videoTrack) {
            videoTrack.enabled = !videoEnabled;
            setVideoEnabled(videoTrack.enabled);

            if (socketRef.current) {
                socketRef.current.emit("user-state-change", { video: videoTrack.enabled });
            }
        }
    };

    // 4. Screen Sharing using RTCRtpSender.replaceTrack
    const toggleScreenShare = async () => {
        if (isScreenSharing) {
            // Stop screen sharing
            stopScreenSharing();
        } else {
            try {
                const stream = await navigator.mediaDevices.getDisplayMedia({
                    video: true,
                    audio: true
                });

                screenStreamRef.current = stream;
                setIsScreenSharing(true);
                const screenTrack = stream.getVideoTracks()[0];

                // Replace video track for all remote peers
                peerConnectionsRef.current.forEach((pc) => {
                    const senders = pc.getSenders();
                    const videoSender = senders.find((s) => s.track && s.track.kind === "video");
                    if (videoSender) {
                        videoSender.replaceTrack(screenTrack);
                    }
                });

                // Display screen stream locally
                if (localVideoRef.current) {
                    localVideoRef.current.srcObject = stream;
                }

                // Handle native browser "Stop sharing" button
                screenTrack.onended = () => {
                    stopScreenSharing();
                };

                if (socketRef.current) {
                    socketRef.current.emit("user-state-change", { isScreenSharing: true });
                }
            } catch (err) {
                console.error("Screen sharing canceled or failed:", err);
                showToast("Screen sharing was canceled or not permitted.");
            }
        }
    };

    const stopScreenSharing = () => {
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((t) => t.stop());
            screenStreamRef.current = null;
        }

        setIsScreenSharing(false);

        // Restore camera track to all remote peers
        const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
        if (cameraTrack) {
            peerConnectionsRef.current.forEach((pc) => {
                const senders = pc.getSenders();
                const videoSender = senders.find((s) => s.track && s.track.kind === "video");
                if (videoSender) {
                    videoSender.replaceTrack(cameraTrack);
                }
            });

            if (localVideoRef.current) {
                localVideoRef.current.srcObject = localStreamRef.current;
            }
        }

        if (socketRef.current) {
            socketRef.current.emit("user-state-change", { isScreenSharing: false });
        }
    };

    // 5. Device Switching & Speaker selection
    const handleAudioDeviceChange = async (deviceId) => {
        setSelectedAudioDevice(deviceId);
        await initLocalMedia(deviceId, selectedVideoDevice, isFrontCamera ? "user" : "environment");
    };

    const handleVideoDeviceChange = async (deviceId) => {
        setSelectedVideoDevice(deviceId);
        await initLocalMedia(selectedAudioDevice, deviceId, isFrontCamera ? "user" : "environment");
    };

    const handleAudioOutputChange = async (deviceId) => {
        setSelectedAudioOutputDevice(deviceId);
        try {
            const videoElements = document.querySelectorAll("video");
            for (const el of videoElements) {
                if (typeof el.setSinkId === "function") {
                    await el.setSinkId(deviceId);
                }
            }
            showToast("Audio output device updated.");
        } catch (err) {
            console.error("Failed to set audio output device:", err);
        }
    };

    const handleToggleFacingMode = async () => {
        const nextFacing = !isFrontCamera;
        setIsFrontCamera(nextFacing);
        await initLocalMedia(selectedAudioDevice, selectedVideoDevice, nextFacing ? "user" : "environment");
        showToast(nextFacing ? "Front camera active" : "Rear camera active");
    };

    // 6. Hand Raising & Reactions
    const toggleHandRaise = () => {
        const nextState = !isHandRaised;
        setIsHandRaised(nextState);
        if (socketRef.current) {
            socketRef.current.emit("raise-hand", nextState);
        }
    };

    const sendReaction = (emoji) => {
        setFloatingReaction(emoji);
        if (socketRef.current) {
            socketRef.current.emit("send-reaction", emoji);
        }
        setTimeout(() => setFloatingReaction(null), 2000);
    };

    // 7. Chat Actions
    const handleSendMessage = () => {
        if (!inputMessage.trim() || !socketRef.current) return;
        socketRef.current.emit("chat-message", inputMessage.trim(), username);
        setInputMessage("");
    };

    const handleDeleteMessage = (messageId) => {
        if (socketRef.current) {
            socketRef.current.emit("delete-message", messageId);
        }
    };

    // 8. Host Actions
    const handleHostMuteAll = () => {
        if (socketRef.current && isHost) {
            socketRef.current.emit("host-mute-all");
            showToast("Muted all participants.");
        }
    };

    const handleHostMuteUser = (targetId) => {
        if (socketRef.current && isHost) {
            socketRef.current.emit("host-mute-user", targetId);
            showToast("Muted participant.");
        }
    };

    const handleHostDisableCamera = (targetId) => {
        if (socketRef.current && isHost) {
            socketRef.current.emit("host-disable-camera", targetId);
            showToast("Disabled participant camera.");
        }
    };

    const handleHostKickUser = (targetId) => {
        if (socketRef.current && isHost) {
            socketRef.current.emit("host-kick-user", targetId);
            showToast("Removed participant from call.");
        }
    };

    const handleEndMeetingForAll = () => {
        if (socketRef.current && isHost) {
            socketRef.current.emit("end-meeting-all");
            handleExitCleanup();
            navigate('/home');
        }
    };

    // 9. Recording + AI Summary Controls
    const toggleRecording = () => {
        if (!isHost) {
            showToast("Only the meeting host can start or stop meeting recording.");
            return;
        }

        if (isRecording) {
            // Stop recording
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
                mediaRecorderRef.current.stop();
            }
            setIsRecording(false);
            if (socketRef.current) {
                socketRef.current.emit("stop-recording");
            }
            showToast("Recording stopped. Finalizing AI meeting summary...");
        } else {
            // Start recording local screen/stream
            try {
                const streamToRecord = screenStreamRef.current || localStreamRef.current;
                if (!streamToRecord) {
                    showToast("No active media stream to record.");
                    return;
                }

                recordedChunksRef.current = [];
                const recorder = new MediaRecorder(streamToRecord, { mimeType: "video/webm;codecs=vp9" });

                recorder.ondataavailable = (e) => {
                    if (e.data.size > 0) {
                        recordedChunksRef.current.push(e.data);
                    }
                };

                recorder.onstop = () => {
                    const blob = new Blob(recordedChunksRef.current, { type: "video/webm" });
                    const downloadUrl = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = downloadUrl;
                    a.download = `RoomVerse-Recording-${url}-${new Date().toISOString().slice(0, 19)}.webm`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(downloadUrl);
                };

                recorder.start(1000); // 1-second chunks
                mediaRecorderRef.current = recorder;
                setIsRecording(true);

                if (socketRef.current) {
                    socketRef.current.emit("start-recording");
                }
                showToast("🔴 Recording & AI summary transcription started!");
            } catch (err) {
                console.error("Recording error:", err);
                showToast("Failed to start recording.");
            }
        }
    };

    const handleRegenerateSummary = async () => {
        try {
            setSummaryStatus("loading");
            const token = localStorage.getItem("token");
            const res = await axios.post(
                `${SERVER_URL}/api/v1/meetings/${url}/summary`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setMeetingSummary(res.data.summary);
            setSummaryStatus("ready");
            showToast("AI Summary regenerated!");
        } catch (err) {
            setSummaryStatus("failed");
            setSummaryError(err.response?.data?.message || err.message || "Failed to regenerate");
            showToast("Failed to regenerate summary.");
        }
    };

    // 10. Copy / Share Invite Link
    const copyInviteLink = async () => {
        const link = window.location.origin + "/" + url;
        try {
            await navigator.clipboard.writeText(link);
            showToast("Meeting link copied to clipboard! 📋");
        } catch {
            showToast("Failed to copy link.");
        }
    };

    const shareMeeting = async () => {
        const link = window.location.origin + "/" + url;
        if (navigator.share) {
            try {
                await navigator.share({
                    title: "Join RoomVerse Video Call",
                    text: `Join my video conference on RoomVerse: ${url}`,
                    url: link
                });
            } catch {
                copyInviteLink();
            }
        } else {
            copyInviteLink();
        }
    };

    // 11. Fullscreen toggle
    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
            setIsFullscreen(true);
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
                setIsFullscreen(false);
            }
        }
    };

    // 12. Full Unmount Cleanup
    const handleExitCleanup = () => {
        // Stop local stream tracks
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((t) => t.stop());
            localStreamRef.current = null;
        }

        // Stop screen stream tracks
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((t) => t.stop());
            screenStreamRef.current = null;
        }

        // Close all peer connections
        peerConnectionsRef.current.forEach((pc) => {
            pc.close();
        });
        peerConnectionsRef.current.clear();

        // Disconnect socket and remove listeners
        if (socketRef.current) {
            socketRef.current.disconnect();
            socketRef.current = null;
        }
    };

    useEffect(() => {
        return () => {
            handleExitCleanup();
        };
    }, []);

    // ─── RENDER: LOBBY SETUP SCREEN ──────────────────────────
    if (askForUsername) {
        return (
            <div className={styles.setupContainer}>
                <h1>Ready to join?</h1>
                <p>Meeting code: <strong style={{ color: '#fff' }}>{url}</strong></p>

                <div className={styles.setupPreviewBox}>
                    {!videoEnabled ? (
                        <div className={styles.videoAvatarPlaceholder} style={{ width: 100, height: 100, fontSize: '2.5rem' }}>
                            {(username || "U").charAt(0).toUpperCase()}
                        </div>
                    ) : (
                        <video
                            ref={(ref) => {
                                localVideoRef.current = ref;
                                if (ref && localStreamRef.current && ref.srcObject !== localStreamRef.current) {
                                    ref.srcObject = localStreamRef.current;
                                }
                            }}
                            autoPlay
                            muted
                            playsInline
                        />
                    )}
                    <div className={styles.setupControlOverlay}>
                        <IconButton
                            onClick={toggleAudio}
                            style={{ color: audioEnabled ? "#fff" : "#ef4444" }}
                        >
                            {audioEnabled ? <MicIcon /> : <MicOffIcon />}
                        </IconButton>
                        <IconButton
                            onClick={toggleVideo}
                            style={{ color: videoEnabled ? "#fff" : "#ef4444" }}
                        >
                            {videoEnabled ? <VideocamIcon /> : <VideocamOffIcon />}
                        </IconButton>
                    </div>
                </div>

                <div className={styles.formContainer}>
                    <input
                        type="text"
                        placeholder="Your Name"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && username.trim() && handleConnect()}
                        autoFocus
                    />
                    <button type="button" onClick={handleConnect} disabled={!username.trim()}>
                        Join Now
                    </button>
                </div>
            </div>
        );
    }

    // Determine main pinned video or default speaker
    const pinnedVideo = videos.find((v) => v.socketId === pinnedSocketId);

    // ─── RENDER: IN-CALL CONFERENCE VIEW ────────────────────
    return (
        <div className={styles.meetVideoContainer}>
            {/* ── Top Meeting Header ── */}
            <header className={styles.meetingHeader}>
                <div className={styles.headerLeft}>
                    <span className={styles.headerBrand}>RoomVerse</span>
                    <div className={styles.meetingCodeBadge}>
                        <span>{url}</span>
                        <Tooltip title="Copy invitation link">
                            <button className={styles.copyBtn} onClick={copyInviteLink}>
                                <ContentCopyIcon style={{ fontSize: 14 }} />
                            </button>
                        </Tooltip>
                    </div>
                    <Tooltip title="Share meeting">
                        <button className={styles.copyBtn} onClick={shareMeeting}>
                            <ShareIcon style={{ fontSize: 16 }} />
                        </button>
                    </Tooltip>
                </div>

                <div className={styles.headerCenter}>
                    <span className={styles.callTimer}>⏱️ {formatDuration(meetingDuration)}</span>
                    {isRecording && (
                        <div className={styles.recordingBadge}>
                            <div className={styles.recordingDot}></div>
                            <span>REC</span>
                        </div>
                    )}
                </div>

                <div className={styles.headerRight}>
                    {meetingSummary && (
                        <Tooltip title="View AI Meeting Summary">
                            <button
                                onClick={() => setSummaryModalOpen(true)}
                                style={{
                                    background: "linear-gradient(135deg, #6366f1, #a855f7)",
                                    border: "none",
                                    color: "#fff",
                                    padding: "6px 12px",
                                    borderRadius: "8px",
                                    fontSize: "0.8rem",
                                    fontWeight: 600,
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 6,
                                    cursor: "pointer",
                                    boxShadow: "0 2px 8px rgba(99, 102, 241, 0.4)"
                                }}
                            >
                                <AutoAwesomeIcon style={{ fontSize: 16 }} />
                                <span>AI Summary</span>
                            </button>
                        </Tooltip>
                    )}
                    <Tooltip title="Layout Mode">
                        <IconButton
                            className={styles.ctrlBtn}
                            onClick={() => setLayoutMode(layoutMode === "grid" ? "speaker" : "grid")}
                        >
                            {layoutMode === "grid" ? <ViewSidebarIcon fontSize="small" /> : <GridViewIcon fontSize="small" />}
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Device Settings">
                        <IconButton className={styles.ctrlBtn} onClick={() => setShowDeviceSettings(true)}>
                            <SettingsIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Fullscreen">
                        <IconButton className={styles.ctrlBtn} onClick={toggleFullscreen}>
                            {isFullscreen ? <FullscreenExitIcon fontSize="small" /> : <FullscreenIcon fontSize="small" />}
                        </IconButton>
                    </Tooltip>
                </div>
            </header>

            {/* ── Main Conference Area ── */}
            <div className={styles.conferenceArea}>
                {isRecording && (
                    <div
                        style={{
                            backgroundColor: "rgba(220, 38, 38, 0.9)",
                            color: "#fff",
                            padding: "8px 16px",
                            borderRadius: "8px",
                            fontSize: "0.82rem",
                            fontWeight: 600,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 10,
                            margin: "0 12px 10px 12px",
                            boxShadow: "0 4px 12px rgba(220, 38, 38, 0.3)"
                        }}
                    >
                        <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "#fff", display: "inline-block" }}></span>
                        <span>🔴 RECORDING & AI TRANSCRIPTION ACTIVE: Spoken audio is being transcribed to generate an AI meeting summary.</span>
                    </div>
                )}
                {isScreenSharing && (
                    <div className={styles.screenShareBanner}>
                        <span>🖥️ You are presenting your screen to everyone.</span>
                    </div>
                )}

                {/* Grid Layout vs Speaker / Pinned Layout */}
                {layoutMode === "grid" || !pinnedVideo ? (
                    <div className={styles.conferenceView} data-count={videos.length || 1}>
                        {videos.length === 0 ? (
                            <div className={styles.videoTile} style={{ width: '100%', height: '100%', maxWidth: '880px', margin: 'auto' }}>
                                {!videoEnabled ? (
                                    <div className={styles.videoAvatarPlaceholder}>
                                        {(username || "U").charAt(0).toUpperCase()}
                                    </div>
                                ) : (
                                    <video
                                        ref={(ref) => {
                                            if (ref && localStreamRef.current && ref.srcObject !== localStreamRef.current) {
                                                ref.srcObject = localStreamRef.current;
                                            }
                                        }}
                                        autoPlay
                                        muted
                                        playsInline
                                    />
                                )}
                                <div className={styles.tileNameBadge}>
                                    <span>{username} (You)</span>
                                    {isHost && <span className={styles.hostBadge}>Host</span>}
                                </div>
                                <div style={{ position: 'absolute', top: 20, textAlign: 'center', width: '100%', pointerEvents: 'none' }}>
                                    <span style={{ background: 'rgba(0,0,0,0.65)', color: '#fff', padding: '8px 18px', borderRadius: '20px', fontSize: '0.85rem' }}>
                                        Waiting for others to join... Share meeting code: <strong style={{ color: '#60a5fa' }}>{url}</strong>
                                    </span>
                                </div>
                            </div>
                        ) : (
                            videos.map((video) => {
                                const isUserMuted = video.audio === false;
                                const isUserCamOff = video.video === false;
                                const isPinned = pinnedSocketId === video.socketId;
                                const participantInfo = participants.find((p) => p.socketId === video.socketId);
                                const displayName = participantInfo?.name || participantInfo?.username || video.username || "Participant";
                                const isParticipantHost = participantInfo?.isHost || video.isHost;
                                const hasHandRaised = participantInfo?.isHandRaised || video.isHandRaised;

                                return (
                                    <div
                                        key={video.socketId}
                                        className={`${styles.videoTile} ${isPinned ? styles.pinned : ''}`}
                                        onClick={() => setPinnedSocketId(isPinned ? null : video.socketId)}
                                        title="Click to pin/unpin participant"
                                    >
                                        <video
                                            ref={(ref) => {
                                                if (ref && video.stream && ref.srcObject !== video.stream) {
                                                    ref.srcObject = video.stream;
                                                }
                                            }}
                                            autoPlay
                                            playsInline
                                        />

                                        {/* Tile Overlay Info */}
                                        <div className={styles.tileNameBadge}>
                                            <span>{displayName}</span>
                                            {isParticipantHost && <span className={styles.hostBadge}>Host</span>}
                                        </div>

                                        <div className={styles.tileIcons}>
                                            {hasHandRaised && <span className={styles.handBadge}>✋ Hand</span>}
                                            {isUserMuted && (
                                                <span className={styles.iconBadge} style={{ color: "#ef4444" }}>
                                                    <MicOffIcon fontSize="inherit" />
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                ) : (
                    /* Speaker / Pinned Layout */
                    <div className={styles.speakerLayout}>
                        <div className={styles.mainSpeakerStage}>
                            <video
                                ref={(ref) => {
                                    if (ref && pinnedVideo.stream && ref.srcObject !== pinnedVideo.stream) {
                                        ref.srcObject = pinnedVideo.stream;
                                    }
                                }}
                                autoPlay
                                playsInline
                            />
                            <div className={styles.tileNameBadge}>
                                <span>{participants.find(p => p.socketId === pinnedVideo.socketId)?.name || pinnedVideo.username || "Participant"} (Pinned)</span>
                            </div>
                        </div>

                        <div className={styles.thumbnailsStrip}>
                            {videos.map((v) => {
                                const thumbInfo = participants.find(p => p.socketId === v.socketId);
                                const thumbName = thumbInfo?.name || thumbInfo?.username || v.username || "User";
                                return (
                                    <div
                                        key={v.socketId}
                                        className={styles.thumbnailTile}
                                        onClick={() => setPinnedSocketId(v.socketId)}
                                    >
                                        <video
                                            ref={(ref) => {
                                                if (ref && v.stream && ref.srcObject !== v.stream) {
                                                    ref.srcObject = v.stream;
                                                }
                                            }}
                                            autoPlay
                                            playsInline
                                        />
                                        <div className={styles.tileNameBadge} style={{ fontSize: "0.7rem", padding: "2px 6px" }}>
                                            {thumbName}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ── Local PIP Video (shown when other participants are in call) ── */}
                {videos.length > 0 && (
                    <video
                        className={styles.meetUserVideo}
                        ref={(ref) => {
                            localVideoRef.current = ref;
                            if (ref && localStreamRef.current && ref.srcObject !== localStreamRef.current) {
                                ref.srcObject = localStreamRef.current;
                            }
                        }}
                        autoPlay
                        muted
                        playsInline
                    />
                )}

                {/* ── Side Panel: Real-Time Chat ── */}
                {activeSidebar === 'chat' && (
                    <aside className={styles.sidePanel}>
                        <div className={styles.sidePanelHeader}>
                            <h3>In-Call Messages</h3>
                            <button className={styles.closePanelBtn} onClick={() => setActiveSidebar(null)}>×</button>
                        </div>

                        <div className={styles.chatMessages}>
                            {messages.length === 0 ? (
                                <div style={{ color: "#777", textAlign: "center", marginTop: 40, fontSize: "0.85rem" }}>
                                    No messages yet. Say hello! 👋
                                </div>
                            ) : (
                                messages.map((m) => {
                                    const canDelete = m.socketIdSender === socketIdRef.current || isHost;
                                    return (
                                        <div key={m.id} className={styles.chatMsgItem}>
                                            <div className={styles.chatMsgHeader}>
                                                <span className={styles.chatSender}>{m.sender}</span>
                                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                                    <span className={styles.chatTime}>{m.timestamp}</span>
                                                    {canDelete && (
                                                        <button
                                                            onClick={() => handleDeleteMessage(m.id)}
                                                            style={{ background: "none", border: "none", color: "#888", cursor: "pointer", padding: 0 }}
                                                            title="Delete message"
                                                        >
                                                            <DeleteOutlineIcon style={{ fontSize: 14 }} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                            <p className={styles.chatText}>{m.data}</p>
                                        </div>
                                    );
                                })
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Quick Emoji row */}
                        <div className={styles.chatEmojiRow}>
                            {["😀", "😂", "👍", "❤️", "👏", "🎉", "🔥"].map((emoji) => (
                                <button
                                    key={emoji}
                                    type="button"
                                    className={styles.emojiQuickBtn}
                                    onClick={() => setInputMessage((prev) => prev + emoji)}
                                >
                                    {emoji}
                                </button>
                            ))}
                        </div>

                        <div className={styles.chatInputArea}>
                            <input
                                type="text"
                                placeholder="Send a message to everyone…"
                                value={inputMessage}
                                onChange={(e) => setInputMessage(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                            />
                            <button type="button" onClick={handleSendMessage} disabled={!inputMessage.trim()}>
                                Send
                            </button>
                        </div>
                    </aside>
                )}

                {/* ── Side Panel: Participants List & Host Controls ── */}
                {activeSidebar === 'participants' && (
                    <aside className={styles.sidePanel}>
                        <div className={styles.sidePanelHeader}>
                            <h3>People ({participants.length || 1})</h3>
                            <button className={styles.closePanelBtn} onClick={() => setActiveSidebar(null)}>×</button>
                        </div>

                        {isHost && (
                            <div style={{ padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", gap: 8 }}>
                                <button
                                    type="button"
                                    onClick={handleHostMuteAll}
                                    style={{
                                        flex: 1,
                                        padding: "7px 10px",
                                        background: "rgba(239, 68, 68, 0.2)",
                                        border: "1px solid rgba(239, 68, 68, 0.4)",
                                        borderRadius: 6,
                                        color: "#f87171",
                                        fontSize: "0.8rem",
                                        fontWeight: 600,
                                        cursor: "pointer"
                                    }}
                                >
                                    Mute All
                                </button>
                            </div>
                        )}

                        <div className={styles.participantsList}>
                            {participants.map((p) => {
                                const isSelf = p.socketId === socketIdRef.current;
                                return (
                                    <div key={p.socketId} className={styles.participantItem}>
                                        <div className={styles.participantNameCol}>
                                            <div className={styles.participantAvatar}>
                                                {(p.name || "U").charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <div style={{ fontSize: "0.85rem", fontWeight: 500 }}>
                                                    {p.name} {isSelf && "(You)"}
                                                </div>
                                                <div style={{ fontSize: "0.72rem", color: "#888" }}>
                                                    {p.isHost ? "Meeting Host" : "Participant"}
                                                </div>
                                            </div>
                                        </div>

                                        <div className={styles.participantActions}>
                                            {p.isHandRaised && <span style={{ fontSize: "1rem" }}>✋</span>}
                                            {isHost && !isSelf && (
                                                <>
                                                    <Tooltip title="Mute Participant">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => handleHostMuteUser(p.socketId)}
                                                            style={{ color: "#aaa" }}
                                                        >
                                                            <MicOffIcon fontSize="inherit" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Disable Camera">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => handleHostDisableCamera(p.socketId)}
                                                            style={{ color: "#aaa" }}
                                                        >
                                                            <VideocamOffIcon fontSize="inherit" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Remove User">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => handleHostKickUser(p.socketId)}
                                                            style={{ color: "#ef4444" }}
                                                        >
                                                            <CallEndIcon fontSize="inherit" />
                                                        </IconButton>
                                                    </Tooltip>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </aside>
                )}

                {/* ── Collaborative Whiteboard ── */}
                <Whiteboard
                    isOpen={showWhiteboard}
                    onClose={() => setShowWhiteboard(false)}
                    socket={socketRef.current}
                />

                {/* ── Floating Reaction Animation ── */}
                {floatingReaction && (
                    <div className={styles.reactionFloating}>
                        {floatingReaction}
                    </div>
                )}
            </div>

            {/* ── Bottom Controls Bar ── */}
            <footer className={styles.buttonContainer}>
                {/* Microphone Toggle */}
                <Tooltip title={audioEnabled ? "Turn off microphone" : "Turn on microphone"}>
                    <IconButton
                        className={`${styles.ctrlBtn} ${!audioEnabled ? styles.ctrlBtnOff : ''}`}
                        onClick={toggleAudio}
                    >
                        {audioEnabled ? <MicIcon /> : <MicOffIcon />}
                    </IconButton>
                </Tooltip>

                {/* Camera Toggle */}
                <Tooltip title={videoEnabled ? "Turn off camera" : "Turn on camera"}>
                    <IconButton
                        className={`${styles.ctrlBtn} ${!videoEnabled ? styles.ctrlBtnOff : ''}`}
                        onClick={toggleVideo}
                    >
                        {videoEnabled ? <VideocamIcon /> : <VideocamOffIcon />}
                    </IconButton>
                </Tooltip>

                {/* Screen Share */}
                <Tooltip title={isScreenSharing ? "Stop presenting" : "Share screen"}>
                    <IconButton
                        className={`${styles.ctrlBtn} ${isScreenSharing ? styles.ctrlBtnActive : ''}`}
                        onClick={toggleScreenShare}
                    >
                        {isScreenSharing ? <StopScreenShareIcon /> : <ScreenShareIcon />}
                    </IconButton>
                </Tooltip>

                {/* Raise / Lower Hand */}
                <Tooltip title={isHandRaised ? "Lower hand" : "Raise hand"}>
                    <IconButton
                        className={`${styles.ctrlBtn} ${isHandRaised ? styles.ctrlBtnActive : ''}`}
                        onClick={toggleHandRaise}
                    >
                        <PanToolIcon />
                    </IconButton>
                </Tooltip>

                {/* Floating Reactions Trigger */}
                <div style={{ display: "flex", gap: 2 }}>
                    {["👍", "❤️", "👏", "🎉", "😂"].map((emoji) => (
                        <button
                            key={emoji}
                            type="button"
                            onClick={() => sendReaction(emoji)}
                            style={{
                                background: "none",
                                border: "none",
                                fontSize: "1.2rem",
                                cursor: "pointer",
                                padding: "4px",
                                borderRadius: "6px"
                            }}
                            title={`Send ${emoji}`}
                        >
                            {emoji}
                        </button>
                    ))}
                </div>

                {/* Whiteboard */}
                <Tooltip title="Whiteboard">
                    <IconButton
                        className={`${styles.ctrlBtn} ${showWhiteboard ? styles.ctrlBtnActive : ''}`}
                        onClick={() => setShowWhiteboard(!showWhiteboard)}
                    >
                        <GestureIcon />
                    </IconButton>
                </Tooltip>

                {/* Polls */}
                <Tooltip title="Polls & Voting">
                    <IconButton
                        className={styles.ctrlBtn}
                        onClick={() => setShowPolls(true)}
                    >
                        <PollIcon />
                    </IconButton>
                </Tooltip>

                {/* Recording + AI Summary */}
                <Tooltip title={isRecording ? "Stop recording & generate AI summary" : (isHost ? "Record meeting + AI summary" : "Recording in progress by Host")}>
                    <IconButton
                        className={`${styles.ctrlBtn} ${isRecording ? styles.ctrlBtnOff : ''}`}
                        onClick={toggleRecording}
                    >
                        {isRecording ? <StopCircleIcon /> : <FiberManualRecordIcon />}
                    </IconButton>
                </Tooltip>

                {/* Chat Panel Toggle */}
                <Tooltip title="Chat">
                    <Badge badgeContent={unreadMessages} color="primary">
                        <IconButton
                            className={`${styles.ctrlBtn} ${activeSidebar === 'chat' ? styles.ctrlBtnActive : ''}`}
                            onClick={() => setActiveSidebar(activeSidebar === 'chat' ? null : 'chat')}
                        >
                            <ChatIcon />
                        </IconButton>
                    </Badge>
                </Tooltip>

                {/* Participants Panel Toggle */}
                <Tooltip title="Participants">
                    <Badge badgeContent={participants.length || 1} color="default">
                        <IconButton
                            className={`${styles.ctrlBtn} ${activeSidebar === 'participants' ? styles.ctrlBtnActive : ''}`}
                            onClick={() => setActiveSidebar(activeSidebar === 'participants' ? null : 'participants')}
                        >
                            <PeopleIcon />
                        </IconButton>
                    </Badge>
                </Tooltip>

                {/* End / Leave Call */}
                <Tooltip title="Leave Call">
                    <IconButton
                        className={styles.ctrlBtnEnd}
                        onClick={() => setShowLeaveDialog(true)}
                    >
                        <CallEndIcon />
                    </IconButton>
                </Tooltip>
            </footer>

            {/* ── Device Settings Modal ── */}
            <DeviceSettingsModal
                isOpen={showDeviceSettings}
                onClose={() => setShowDeviceSettings(false)}
                selectedAudioDevice={selectedAudioDevice}
                selectedVideoDevice={selectedVideoDevice}
                selectedAudioOutputDevice={selectedAudioOutputDevice}
                onAudioDeviceChange={handleAudioDeviceChange}
                onVideoDeviceChange={handleVideoDeviceChange}
                onAudioOutputChange={handleAudioOutputChange}
                onToggleFacingMode={handleToggleFacingMode}
            />

            {/* ── Polls Modal ── */}
            <PollsModal
                isOpen={showPolls}
                onClose={() => setShowPolls(false)}
                polls={polls}
                isHost={isHost}
                onVote={(pollId, optIdx) => socketRef.current?.emit("vote-poll", { pollId, optionIndex: optIdx })}
                onCreatePoll={(pollData) => socketRef.current?.emit("create-poll", pollData)}
            />

            {/* ── Leave / End Meeting Confirmation Dialog ── */}
            {showLeaveDialog && (
                <div className={styles.dialogOverlay} onClick={() => setShowLeaveDialog(false)}>
                    <div className={styles.dialogBox} onClick={(e) => e.stopPropagation()}>
                        <h3>Leave Meeting</h3>
                        <p>Are you sure you want to leave this meeting?</p>
                        <div className={styles.dialogButtons}>
                            <button
                                type="button"
                                onClick={() => setShowLeaveDialog(false)}
                                style={{
                                    padding: "8px 16px",
                                    background: "rgba(255,255,255,0.1)",
                                    border: "none",
                                    borderRadius: 8,
                                    color: "#fff",
                                    cursor: "pointer"
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    handleExitCleanup();
                                    navigate('/home');
                                }}
                                style={{
                                    padding: "8px 16px",
                                    background: "#eab308",
                                    border: "none",
                                    borderRadius: 8,
                                    color: "#000",
                                    fontWeight: 600,
                                    cursor: "pointer"
                                }}
                            >
                                Leave Meeting
                            </button>
                            {isHost && (
                                <button
                                    type="button"
                                    onClick={handleEndMeetingForAll}
                                    style={{
                                        padding: "8px 16px",
                                        background: "#ef4444",
                                        border: "none",
                                        borderRadius: 8,
                                        color: "#fff",
                                        fontWeight: 600,
                                        cursor: "pointer"
                                    }}
                                >
                                    End Meeting for All
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ── Meeting Summary Modal ── */}
            <MeetingSummaryModal
                isOpen={summaryModalOpen}
                onClose={() => setSummaryModalOpen(false)}
                summary={meetingSummary}
                status={summaryStatus}
                error={summaryError}
                onRegenerate={isHost ? handleRegenerateSummary : null}
                isHost={isHost}
                meetingCode={url}
            />

            {/* ── Toast Alert ── */}
            {toastMessage && (
                <div className="auth-toast" style={{ bottom: 85 }} onClick={() => setToastMessage("")}>
                    {toastMessage}
                </div>
            )}
        </div>
    );
}
