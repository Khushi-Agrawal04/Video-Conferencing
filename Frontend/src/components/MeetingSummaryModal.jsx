import React, { useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";

export default function MeetingSummaryModal({
    isOpen,
    onClose,
    summary,
    status = "ready", // "loading" | "ready" | "failed"
    error = "",
    onRegenerate,
    isHost = false,
    meetingCode = ""
}) {
    const [copied, setCopied] = useState(false);

    if (!isOpen) return null;

    const formatMarkdown = () => {
        if (!summary) return "";
        let md = `# ${summary.title || "Meeting Summary"}\n\n`;
        md += `**Meeting Code:** ${meetingCode}\n`;
        md += `**Date:** ${new Date().toLocaleDateString()}\n\n`;

        if (summary.overview) {
            md += `## 📋 Overview\n${summary.overview}\n\n`;
        }

        if (summary.keyPoints && summary.keyPoints.length > 0) {
            md += `## 💡 Key Discussion Points\n`;
            summary.keyPoints.forEach((kp) => (md += `- ${kp}\n`));
            md += "\n";
        }

        if (summary.decisions && summary.decisions.length > 0) {
            md += `## ⚖️ Decisions Made\n`;
            summary.decisions.forEach((d) => (md += `- ${d}\n`));
            md += "\n";
        }

        if (summary.actionItems && summary.actionItems.length > 0) {
            md += `## ✅ Action Items\n`;
            summary.actionItems.forEach((item) => {
                const owner = item.owner && item.owner !== "Unassigned" ? `(@${item.owner})` : "";
                const due = item.due ? `[Due: ${item.due}]` : "";
                md += `- [ ] ${item.task} ${owner} ${due}\n`;
            });
            md += "\n";
        }

        if (summary.nextSteps && summary.nextSteps.length > 0) {
            md += `## 🚀 Next Steps\n`;
            summary.nextSteps.forEach((ns) => (md += `- ${ns}\n`));
            md += "\n";
        }

        return md;
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(formatMarkdown());
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // fallback
        }
    };

    const handleDownload = () => {
        const text = formatMarkdown();
        const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Meeting-Summary-${meetingCode || "RoomVerse"}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <div
            style={{
                position: "fixed",
                inset: 0,
                backgroundColor: "rgba(0, 0, 0, 0.75)",
                backdropFilter: "blur(4px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 1000,
                padding: "20px"
            }}
            onClick={onClose}
        >
            <div
                style={{
                    backgroundColor: "#1e2229",
                    color: "#f3f4f6",
                    borderRadius: "16px",
                    width: "100%",
                    maxWidth: "720px",
                    maxHeight: "85vh",
                    display: "flex",
                    flexDirection: "column",
                    boxShadow: "0 20px 40px rgba(0, 0, 0, 0.6)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    overflow: "hidden"
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div
                    style={{
                        padding: "16px 24px",
                        borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between"
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div
                            style={{
                                background: "linear-gradient(135deg, #6366f1, #a855f7)",
                                padding: "6px",
                                borderRadius: "8px",
                                display: "flex"
                            }}
                        >
                            <AutoAwesomeIcon style={{ fontSize: 20, color: "#fff" }} />
                        </div>
                        <div>
                            <h2 style={{ fontSize: "1.15rem", fontWeight: 600, margin: 0 }}>
                                AI Meeting Summary
                            </h2>
                            <span style={{ fontSize: "0.75rem", color: "#9ca3af" }}>
                                RoomVerse Intelligence • {meetingCode}
                            </span>
                        </div>
                    </div>

                    <button
                        onClick={onClose}
                        style={{
                            background: "transparent",
                            border: "none",
                            color: "#9ca3af",
                            cursor: "pointer",
                            padding: "6px",
                            borderRadius: "6px",
                            display: "flex"
                        }}
                    >
                        <CloseIcon fontSize="small" />
                    </button>
                </div>

                {/* Body Content */}
                <div
                    style={{
                        padding: "24px",
                        overflowY: "auto",
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        gap: "20px"
                    }}
                >
                    {/* Loading State */}
                    {status === "loading" && (
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                padding: "60px 20px",
                                gap: 16
                            }}
                        >
                            <div
                                style={{
                                    width: 44,
                                    height: 44,
                                    border: "3px solid rgba(168, 85, 247, 0.2)",
                                    borderTopColor: "#a855f7",
                                    borderRadius: "50%",
                                    animation: "spin 1s linear infinite"
                                }}
                            />
                            <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
                            <div style={{ textAlign: "center" }}>
                                <h3 style={{ fontSize: "1.05rem", fontWeight: 600, margin: "0 0 4px 0" }}>
                                    Generating AI Summary…
                                </h3>
                                <p style={{ fontSize: "0.85rem", color: "#9ca3af", margin: 0 }}>
                                    Analyzing the recorded conversation, key decisions, and action items.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Error State */}
                    {status === "failed" && (
                        <div
                            style={{
                                backgroundColor: "rgba(239, 68, 68, 0.1)",
                                border: "1px solid rgba(239, 68, 68, 0.25)",
                                borderRadius: "10px",
                                padding: "20px",
                                textAlign: "center"
                            }}
                        >
                            <h4 style={{ color: "#f87171", margin: "0 0 8px 0" }}>
                                Could not generate summary
                            </h4>
                            <p style={{ fontSize: "0.85rem", color: "#d1d5db", margin: "0 0 16px 0" }}>
                                {error || "An error occurred while calling the AI summary service."}
                            </p>
                            {isHost && onRegenerate && (
                                <button
                                    onClick={onRegenerate}
                                    style={{
                                        background: "#ef4444",
                                        color: "#fff",
                                        border: "none",
                                        padding: "8px 16px",
                                        borderRadius: "6px",
                                        fontSize: "0.85rem",
                                        fontWeight: 600,
                                        cursor: "pointer",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 6
                                    }}
                                >
                                    <RefreshIcon fontSize="small" /> Retry Summary Generation
                                </button>
                            )}
                        </div>
                    )}

                    {/* Ready State */}
                    {status === "ready" && summary && (
                        <>
                            {/* Title & Overview Banner */}
                            <div
                                style={{
                                    backgroundColor: "rgba(99, 102, 241, 0.08)",
                                    border: "1px solid rgba(99, 102, 241, 0.2)",
                                    borderRadius: "12px",
                                    padding: "16px 20px"
                                }}
                            >
                                <h3 style={{ fontSize: "1.1rem", fontWeight: 600, color: "#fff", margin: "0 0 8px 0" }}>
                                    {summary.title || "Meeting Summary"}
                                </h3>
                                <p style={{ fontSize: "0.92rem", lineHeight: 1.6, color: "#d1d5db", margin: 0 }}>
                                    {summary.overview}
                                </p>
                            </div>

                            {/* Key Discussion Points */}
                            {summary.keyPoints && summary.keyPoints.length > 0 && (
                                <div>
                                    <h4 style={{ fontSize: "0.9rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "#a5b4fc", margin: "0 0 10px 0" }}>
                                        Key Discussion Points
                                    </h4>
                                    <ul style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "6px" }}>
                                        {summary.keyPoints.map((point, idx) => (
                                            <li key={idx} style={{ fontSize: "0.88rem", lineHeight: 1.5, color: "#e5e7eb" }}>
                                                {point}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {/* Decisions Made */}
                            {summary.decisions && summary.decisions.length > 0 && (
                                <div>
                                    <h4 style={{ fontSize: "0.9rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "#34d399", margin: "0 0 10px 0" }}>
                                        Decisions Made
                                    </h4>
                                    <ul style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "6px" }}>
                                        {summary.decisions.map((decision, idx) => (
                                            <li key={idx} style={{ fontSize: "0.88rem", lineHeight: 1.5, color: "#e5e7eb" }}>
                                                {decision}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {/* Action Items */}
                            {summary.actionItems && summary.actionItems.length > 0 && (
                                <div>
                                    <h4 style={{ fontSize: "0.9rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "#fbbf24", margin: "0 0 10px 0" }}>
                                        Action Items
                                    </h4>
                                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                        {summary.actionItems.map((item, idx) => (
                                            <div
                                                key={idx}
                                                style={{
                                                    backgroundColor: "rgba(255, 255, 255, 0.04)",
                                                    border: "1px solid rgba(255, 255, 255, 0.06)",
                                                    borderRadius: "8px",
                                                    padding: "10px 14px",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "space-between",
                                                    gap: 12
                                                }}
                                            >
                                                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.88rem" }}>
                                                    <CheckCircleOutlinedIcon style={{ fontSize: 18, color: "#10b981" }} />
                                                    <span>{item.task}</span>
                                                </div>
                                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                    {item.owner && (
                                                        <span
                                                            style={{
                                                                fontSize: "0.75rem",
                                                                backgroundColor: "rgba(99, 102, 241, 0.2)",
                                                                color: "#c7d2fe",
                                                                padding: "2px 8px",
                                                                borderRadius: "12px",
                                                                fontWeight: 500
                                                            }}
                                                        >
                                                            {item.owner}
                                                        </span>
                                                    )}
                                                    {item.due && (
                                                        <span
                                                            style={{
                                                                fontSize: "0.75rem",
                                                                backgroundColor: "rgba(245, 158, 11, 0.2)",
                                                                color: "#fde68a",
                                                                padding: "2px 8px",
                                                                borderRadius: "12px"
                                                            }}
                                                        >
                                                            Due: {item.due}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Next Steps */}
                            {summary.nextSteps && summary.nextSteps.length > 0 && (
                                <div>
                                    <h4 style={{ fontSize: "0.9rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "#60a5fa", margin: "0 0 10px 0" }}>
                                        Next Steps
                                    </h4>
                                    <ul style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "6px" }}>
                                        {summary.nextSteps.map((step, idx) => (
                                            <li key={idx} style={{ fontSize: "0.88rem", lineHeight: 1.5, color: "#e5e7eb" }}>
                                                {step}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Footer Controls */}
                <div
                    style={{
                        padding: "16px 24px",
                        borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        backgroundColor: "#171a1f"
                    }}
                >
                    <div style={{ display: "flex", gap: 8 }}>
                        {status === "ready" && summary && (
                            <>
                                <button
                                    onClick={handleCopy}
                                    style={{
                                        padding: "8px 14px",
                                        background: "rgba(255, 255, 255, 0.08)",
                                        border: "none",
                                        borderRadius: "8px",
                                        color: "#e5e7eb",
                                        fontSize: "0.85rem",
                                        fontWeight: 500,
                                        cursor: "pointer",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 6
                                    }}
                                >
                                    <ContentCopyIcon style={{ fontSize: 15 }} />
                                    {copied ? "Copied!" : "Copy"}
                                </button>
                                <button
                                    onClick={handleDownload}
                                    style={{
                                        padding: "8px 14px",
                                        background: "rgba(255, 255, 255, 0.08)",
                                        border: "none",
                                        borderRadius: "8px",
                                        color: "#e5e7eb",
                                        fontSize: "0.85rem",
                                        fontWeight: 500,
                                        cursor: "pointer",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 6
                                    }}
                                >
                                    <DownloadIcon style={{ fontSize: 16 }} />
                                    Download .md
                                </button>
                            </>
                        )}
                    </div>

                    <div style={{ display: "flex", gap: 10 }}>
                        {isHost && onRegenerate && status !== "loading" && (
                            <button
                                onClick={onRegenerate}
                                style={{
                                    padding: "8px 14px",
                                    background: "rgba(99, 102, 241, 0.15)",
                                    border: "1px solid rgba(99, 102, 241, 0.3)",
                                    borderRadius: "8px",
                                    color: "#a5b4fc",
                                    fontSize: "0.85rem",
                                    fontWeight: 500,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 6
                                }}
                            >
                                <RefreshIcon style={{ fontSize: 16 }} />
                                Regenerate
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            style={{
                                padding: "8px 18px",
                                background: "#4f46e5",
                                border: "none",
                                borderRadius: "8px",
                                color: "#fff",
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
        </div>
    );
}
