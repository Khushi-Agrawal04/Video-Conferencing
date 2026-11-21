import React, { useState } from "react";
import styles from "../styles/videoComponent.module.css";

export default function PollsModal({ isOpen, onClose, polls, onVote, onCreatePoll, isHost }) {
    const [question, setQuestion] = useState("");
    const [options, setOptions] = useState(["", ""]);
    const [showCreate, setShowCreate] = useState(false);

    if (!isOpen) return null;

    const handleAddOption = () => {
        if (options.length < 5) {
            setOptions([...options, ""]);
        }
    };

    const handleOptionChange = (index, val) => {
        const next = [...options];
        next[index] = val;
        setOptions(next);
    };

    const handleCreate = (e) => {
        e.preventDefault();
        const validOptions = options.map(o => o.trim()).filter(Boolean);
        if (!question.trim() || validOptions.length < 2) return;

        onCreatePoll({
            question: question.trim(),
            options: validOptions
        });

        setQuestion("");
        setOptions(["", ""]);
        setShowCreate(false);
    };

    return (
        <div className={styles.dialogOverlay} onClick={onClose}>
            <div className={styles.dialogBox} onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <h3 style={{ margin: 0, fontSize: "1.1rem" }}>📊 Polls & Voting</h3>
                    <button
                        onClick={onClose}
                        style={{ background: "none", border: "none", color: "#888", fontSize: "1.2rem", cursor: "pointer" }}
                    >
                        ×
                    </button>
                </div>

                {!showCreate ? (
                    <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                            <span style={{ fontSize: "0.85rem", color: "#aaa" }}>Active Polls ({polls.length})</span>
                            <button
                                type="button"
                                onClick={() => setShowCreate(true)}
                                style={{
                                    padding: "6px 12px",
                                    background: "#3b82f6",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 6,
                                    fontSize: "0.8rem",
                                    fontWeight: 500,
                                    cursor: "pointer"
                                }}
                            >
                                + Create Poll
                            </button>
                        </div>

                        {polls.length === 0 ? (
                            <div style={{ textAlign: "center", padding: "30px 0", color: "#666", fontSize: "0.88rem" }}>
                                No polls have been created yet.
                            </div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 14, maxHeight: 320, overflowY: "auto" }}>
                                {polls.map((poll) => {
                                    const totalVotes = poll.options.reduce((sum, o) => sum + (o.votes || 0), 0);
                                    return (
                                        <div
                                            key={poll.id}
                                            style={{
                                                background: "rgba(255,255,255,0.04)",
                                                border: "1px solid rgba(255,255,255,0.08)",
                                                borderRadius: 10,
                                                padding: 14
                                            }}
                                        >
                                            <p style={{ fontWeight: 600, fontSize: "0.92rem", margin: "0 0 10px 0" }}>
                                                {poll.question}
                                            </p>
                                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                                {poll.options.map((option, optIdx) => {
                                                    const pct = totalVotes > 0 ? Math.round((option.votes / totalVotes) * 100) : 0;
                                                    return (
                                                        <div key={optIdx} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                                                                <span>{option.text}</span>
                                                                <span style={{ color: "#aaa" }}>{option.votes} ({pct}%)</span>
                                                            </div>
                                                            <div style={{ position: "relative", height: 26, background: "rgba(255,255,255,0.06)", borderRadius: 6, overflow: "hidden" }}>
                                                                <div
                                                                    style={{
                                                                        position: "absolute",
                                                                        top: 0,
                                                                        left: 0,
                                                                        bottom: 0,
                                                                        width: `${pct}%`,
                                                                        background: "#3b82f6",
                                                                        transition: "width 0.3s"
                                                                    }}
                                                                />
                                                                {!poll.hasVoted && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => onVote(poll.id, optIdx)}
                                                                        style={{
                                                                            position: "absolute",
                                                                            inset: 0,
                                                                            background: "transparent",
                                                                            border: "none",
                                                                            color: "#fff",
                                                                            cursor: "pointer",
                                                                            fontSize: "0.78rem",
                                                                            textAlign: "left",
                                                                            paddingLeft: 10,
                                                                            zIndex: 2
                                                                        }}
                                                                    >
                                                                        Vote for this option
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                ) : (
                    <form onSubmit={handleCreate}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div>
                                <label style={{ display: "block", fontSize: "0.8rem", color: "#aaa", marginBottom: 4 }}>
                                    Question
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Which design do you prefer?"
                                    value={question}
                                    onChange={(e) => setQuestion(e.target.value)}
                                    required
                                    style={{
                                        width: "100%",
                                        padding: "8px 12px",
                                        background: "rgba(255,255,255,0.07)",
                                        border: "1px solid rgba(255,255,255,0.15)",
                                        borderRadius: 8,
                                        color: "#fff",
                                        fontSize: "0.85rem",
                                        outline: "none"
                                    }}
                                />
                            </div>

                            <div>
                                <label style={{ display: "block", fontSize: "0.8rem", color: "#aaa", marginBottom: 6 }}>
                                    Options
                                </label>
                                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                    {options.map((opt, i) => (
                                        <input
                                            key={i}
                                            type="text"
                                            placeholder={`Option ${i + 1}`}
                                            value={opt}
                                            onChange={(e) => handleOptionChange(i, e.target.value)}
                                            required={i < 2}
                                            style={{
                                                width: "100%",
                                                padding: "8px 12px",
                                                background: "rgba(255,255,255,0.07)",
                                                border: "1px solid rgba(255,255,255,0.15)",
                                                borderRadius: 8,
                                                color: "#fff",
                                                fontSize: "0.85rem",
                                                outline: "none"
                                            }}
                                        />
                                    ))}
                                </div>

                                {options.length < 5 && (
                                    <button
                                        type="button"
                                        onClick={handleAddOption}
                                        style={{
                                            background: "none",
                                            border: "none",
                                            color: "#60a5fa",
                                            fontSize: "0.8rem",
                                            cursor: "pointer",
                                            marginTop: 6
                                        }}
                                    >
                                        + Add Option
                                    </button>
                                )}
                            </div>

                            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
                                <button
                                    type="button"
                                    onClick={() => setShowCreate(false)}
                                    style={{
                                        padding: "8px 14px",
                                        background: "none",
                                        border: "1px solid rgba(255,255,255,0.2)",
                                        borderRadius: 8,
                                        color: "#ccc",
                                        fontSize: "0.82rem",
                                        cursor: "pointer"
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    style={{
                                        padding: "8px 16px",
                                        background: "#fff",
                                        color: "#111",
                                        border: "none",
                                        borderRadius: 8,
                                        fontSize: "0.82rem",
                                        fontWeight: 600,
                                        cursor: "pointer"
                                    }}
                                >
                                    Launch Poll
                                </button>
                            </div>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}

