import React, { useRef, useState, useEffect } from "react";
import styles from "../styles/videoComponent.module.css";

export default function Whiteboard({ socket, isOpen, onClose }) {
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [color, setColor] = useState("#000000");
    const [lineWidth, setLineWidth] = useState(3);
    const [isEraser, setIsEraser] = useState(false);

    useEffect(() => {
        if (!isOpen) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        const resizeCanvas = () => {
            const rect = canvas.getBoundingClientRect();
            // Store current canvas image data
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            canvas.width = rect.width;
            canvas.height = rect.height;
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.putImageData(imgData, 0, 0);
        };

        // Initialize white background
        canvas.width = canvas.parentElement.clientWidth;
        canvas.height = canvas.parentElement.clientHeight - 50;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        window.addEventListener("resize", resizeCanvas);

        // Listen for remote draw events
        const handleRemoteDraw = (data) => {
            if (!ctx) return;
            ctx.beginPath();
            ctx.strokeStyle = data.color;
            ctx.lineWidth = data.lineWidth;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.moveTo(data.prevX, data.prevY);
            ctx.lineTo(data.x, data.y);
            ctx.stroke();
            ctx.closePath();
        };

        const handleRemoteClear = () => {
            if (!ctx || !canvas) return;
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        };

        if (socket) {
            socket.on("whiteboard-draw", handleRemoteDraw);
            socket.on("whiteboard-clear", handleRemoteClear);
        }

        return () => {
            window.removeEventListener("resize", resizeCanvas);
            if (socket) {
                socket.off("whiteboard-draw", handleRemoteDraw);
                socket.off("whiteboard-clear", handleRemoteClear);
            }
        };
    }, [isOpen, socket]);

    const prevPosRef = useRef({ x: 0, y: 0 });

    const getCanvasPos = (e) => {
        const rect = canvasRef.current.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return {
            x: clientX - rect.left,
            y: clientY - rect.top
        };
    };

    const startDrawing = (e) => {
        setIsDrawing(true);
        const pos = getCanvasPos(e);
        prevPosRef.current = pos;
    };

    const draw = (e) => {
        if (!isDrawing) return;
        const pos = getCanvasPos(e);
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");

        const activeColor = isEraser ? "#ffffff" : color;
        const activeWidth = isEraser ? lineWidth * 4 : lineWidth;

        ctx.beginPath();
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = activeWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.moveTo(prevPosRef.current.x, prevPosRef.current.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        ctx.closePath();

        if (socket) {
            socket.emit("whiteboard-draw", {
                prevX: prevPosRef.current.x,
                prevY: prevPosRef.current.y,
                x: pos.x,
                y: pos.y,
                color: activeColor,
                lineWidth: activeWidth
            });
        }

        prevPosRef.current = pos;
    };

    const stopDrawing = () => {
        setIsDrawing(false);
    };

    const handleClear = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (socket) {
            socket.emit("whiteboard-clear");
        }
    };

    if (!isOpen) return null;

    return (
        <div className={styles.whiteboardOverlay}>
            <div className={styles.whiteboardToolbar}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>🎨 Collaborative Whiteboard</span>

                    {/* Pen vs Eraser */}
                    <button
                        type="button"
                        onClick={() => setIsEraser(false)}
                        style={{
                            padding: "6px 12px",
                            borderRadius: 6,
                            border: "1px solid #ccc",
                            background: !isEraser ? "#111" : "#fff",
                            color: !isEraser ? "#fff" : "#111",
                            cursor: "pointer",
                            fontSize: "0.8rem",
                            fontWeight: 500
                        }}
                    >
                        ✏️ Pen
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsEraser(true)}
                        style={{
                            padding: "6px 12px",
                            borderRadius: 6,
                            border: "1px solid #ccc",
                            background: isEraser ? "#111" : "#fff",
                            color: isEraser ? "#fff" : "#111",
                            cursor: "pointer",
                            fontSize: "0.8rem",
                            fontWeight: 500
                        }}
                    >
                        🧹 Eraser
                    </button>

                    {/* Color picker */}
                    {!isEraser && (
                        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                            {["#000000", "#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6"].map((c) => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => setColor(c)}
                                    style={{
                                        width: 22,
                                        height: 22,
                                        borderRadius: "50%",
                                        background: c,
                                        border: color === c ? "2px solid #000" : "2px solid transparent",
                                        cursor: "pointer",
                                        transform: color === c ? "scale(1.2)" : "scale(1)"
                                    }}
                                />
                            ))}
                        </div>
                    )}

                    {/* Stroke width */}
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.8rem", color: "#666" }}>
                        <span>Size:</span>
                        <input
                            type="range"
                            min="1"
                            max="20"
                            value={lineWidth}
                            onChange={(e) => setLineWidth(Number(e.target.value))}
                            style={{ width: 80, cursor: "pointer" }}
                        />
                    </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <button
                        type="button"
                        onClick={handleClear}
                        style={{
                            padding: "6px 12px",
                            borderRadius: 6,
                            border: "1px solid #ef4444",
                            background: "#fee2e2",
                            color: "#b91c1c",
                            cursor: "pointer",
                            fontSize: "0.8rem",
                            fontWeight: 500
                        }}
                    >
                        Clear All
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{
                            padding: "6px 14px",
                            borderRadius: 6,
                            border: "1px solid #111",
                            background: "#111",
                            color: "#fff",
                            cursor: "pointer",
                            fontSize: "0.8rem",
                            fontWeight: 500
                        }}
                    >
                        Close
                    </button>
                </div>
            </div>

            <canvas
                ref={canvasRef}
                className={styles.whiteboardCanvas}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
            />
        </div>
    );
}

