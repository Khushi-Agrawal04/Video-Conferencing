import React, { useState, useEffect } from "react";
import styles from "../styles/videoComponent.module.css";

export default function DeviceSettingsModal({
    isOpen,
    onClose,
    selectedAudioDevice,
    selectedVideoDevice,
    selectedAudioOutputDevice,
    onAudioDeviceChange,
    onVideoDeviceChange,
    onAudioOutputChange,
    onToggleFacingMode,
    isMobile
}) {
    const [audioInputs, setAudioInputs] = useState([]);
    const [videoInputs, setVideoInputs] = useState([]);
    const [audioOutputs, setAudioOutputs] = useState([]);

    useEffect(() => {
        if (!isOpen) return;

        const enumerate = async () => {
            try {
                const devices = await navigator.mediaDevices.enumerateDevices();
                setAudioInputs(devices.filter((d) => d.kind === "audioinput"));
                setVideoInputs(devices.filter((d) => d.kind === "videoinput"));
                setAudioOutputs(devices.filter((d) => d.kind === "audiooutput"));
            } catch (err) {
                console.error("Device enumeration failed:", err);
            }
        };

        enumerate();
        navigator.mediaDevices.addEventListener("devicechange", enumerate);
        return () => {
            navigator.mediaDevices.removeEventListener("devicechange", enumerate);
        };
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <div className={styles.dialogOverlay} onClick={onClose}>
            <div className={styles.dialogBox} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <h3 style={{ margin: 0, fontSize: "1.1rem" }}>Audio & Video Devices</h3>
                    <button
                        onClick={onClose}
                        style={{ background: "none", border: "none", color: "#888", fontSize: "1.2rem", cursor: "pointer" }}
                    >
                        ×
                    </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    {/* Microphone */}
                    <div>
                        <label style={{ display: "block", fontSize: "0.82rem", color: "#aaa", marginBottom: 6 }}>
                            Microphone (Audio Input)
                        </label>
                        <select
                            value={selectedAudioDevice || ""}
                            onChange={(e) => onAudioDeviceChange(e.target.value)}
                            style={{
                                width: "100%",
                                padding: "9px 12px",
                                background: "rgba(255,255,255,0.08)",
                                border: "1px solid rgba(255,255,255,0.15)",
                                borderRadius: 8,
                                color: "#fff",
                                fontSize: "0.85rem",
                                outline: "none"
                            }}
                        >
                            {audioInputs.map((d, i) => (
                                <option key={d.deviceId || i} value={d.deviceId} style={{ background: "#1c1e22", color: "#fff" }}>
                                    {d.label || `Microphone ${i + 1}`}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Camera */}
                    <div>
                        <label style={{ display: "block", fontSize: "0.82rem", color: "#aaa", marginBottom: 6 }}>
                            Camera (Video Input)
                        </label>
                        <select
                            value={selectedVideoDevice || ""}
                            onChange={(e) => onVideoDeviceChange(e.target.value)}
                            style={{
                                width: "100%",
                                padding: "9px 12px",
                                background: "rgba(255,255,255,0.08)",
                                border: "1px solid rgba(255,255,255,0.15)",
                                borderRadius: 8,
                                color: "#fff",
                                fontSize: "0.85rem",
                                outline: "none"
                            }}
                        >
                            {videoInputs.map((d, i) => (
                                <option key={d.deviceId || i} value={d.deviceId} style={{ background: "#1c1e22", color: "#fff" }}>
                                    {d.label || `Camera ${i + 1}`}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Speaker (Audio Output) */}
                    {audioOutputs.length > 0 && (
                        <div>
                            <label style={{ display: "block", fontSize: "0.82rem", color: "#aaa", marginBottom: 6 }}>
                                Speaker (Audio Output)
                            </label>
                            <select
                                value={selectedAudioOutputDevice || ""}
                                onChange={(e) => onAudioOutputChange(e.target.value)}
                                style={{
                                    width: "100%",
                                    padding: "9px 12px",
                                    background: "rgba(255,255,255,0.08)",
                                    border: "1px solid rgba(255,255,255,0.15)",
                                    borderRadius: 8,
                                    color: "#fff",
                                    fontSize: "0.85rem",
                                    outline: "none"
                                }}
                            >
                                {audioOutputs.map((d, i) => (
                                    <option key={d.deviceId || i} value={d.deviceId} style={{ background: "#1c1e22", color: "#fff" }}>
                                        {d.label || `Speaker ${i + 1}`}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Mobile front/rear flip button */}
                    <div style={{ paddingTop: 8 }}>
                        <button
                            type="button"
                            onClick={onToggleFacingMode}
                            style={{
                                width: "100%",
                                padding: "10px",
                                background: "rgba(255,255,255,0.06)",
                                border: "1px solid rgba(255,255,255,0.12)",
                                borderRadius: 8,
                                color: "#fff",
                                fontSize: "0.85rem",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 8
                            }}
                        >
                            🔄 Switch Front / Rear Camera
                        </button>
                    </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 20 }}>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            padding: "8px 18px",
                            background: "#fff",
                            color: "#111",
                            border: "none",
                            borderRadius: 8,
                            fontSize: "0.85rem",
                            fontWeight: 600,
                            cursor: "pointer"
                        }}
                    >
                        Done
                    </button>
                </div>
            </div>
        </div>
    );
}

