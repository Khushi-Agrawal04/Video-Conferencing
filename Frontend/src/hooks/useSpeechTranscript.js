import { useEffect, useRef, useState, useCallback } from "react";

/**
 * Custom hook for capturing and transmitting local participant speech
 * using the Web Speech Recognition API.
 */
export default function useSpeechTranscript({
    isRecording,
    audioEnabled,
    socket,
    lang = "en-US",
    onSegmentRecorded,
    onUnsupported
}) {
    const [isSupported, setIsSupported] = useState(true);
    const recognitionRef = useRef(null);
    const isManuallyStoppedRef = useRef(false);
    const restartAttemptsRef = useRef(0);
    const restartTimerRef = useRef(null);

    // Check browser support on mount
    useEffect(() => {
        const SpeechRecognition =
            window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            setIsSupported(false);
            if (onUnsupported) {
                onUnsupported();
            }
        }
    }, [onUnsupported]);

    const stopRecognition = useCallback(() => {
        isManuallyStoppedRef.current = true;
        if (restartTimerRef.current) {
            clearTimeout(restartTimerRef.current);
            restartTimerRef.current = null;
        }
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop();
            } catch {
                // Ignore already stopped
            }
            recognitionRef.current = null;
        }
    }, []);

    const startRecognition = useCallback(() => {
        const SpeechRecognition =
            window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) return;

        stopRecognition();
        isManuallyStoppedRef.current = false;

        try {
            const recognition = new SpeechRecognition();
            recognition.continuous = true;
            recognition.interimResults = false;
            recognition.lang = lang;
            recognition.maxAlternatives = 1;

            recognition.onresult = (event) => {
                restartAttemptsRef.current = 0; // reset retry counter on successful speech
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const result = event.results[i];
                    if (result.isFinal) {
                        const transcriptText = result[0]?.transcript?.trim();
                        if (transcriptText) {
                            if (socket && socket.connected) {
                                socket.emit("transcript-segment", {
                                    text: transcriptText,
                                    timestamp: Date.now()
                                });
                            }
                            if (onSegmentRecorded) {
                                onSegmentRecorded(transcriptText);
                            }
                        }
                    }
                }
            };

            recognition.onerror = (event) => {
                console.warn("[SpeechRecognition] Error:", event.error);
                if (event.error === "not-allowed" || event.error === "service-not-allowed") {
                    isManuallyStoppedRef.current = true;
                }
            };

            recognition.onend = () => {
                // Auto-restart if recording is still active and mic is unmuted
                if (!isManuallyStoppedRef.current && isRecording && audioEnabled) {
                    if (restartAttemptsRef.current < 10) {
                        restartAttemptsRef.current += 1;
                        restartTimerRef.current = setTimeout(() => {
                            if (!isManuallyStoppedRef.current && isRecording && audioEnabled) {
                                startRecognition();
                            }
                        }, 500);
                    }
                }
            };

            recognition.start();
            recognitionRef.current = recognition;
        } catch (err) {
            console.error("[SpeechRecognition] Failed to start:", err);
        }
    }, [lang, socket, isRecording, audioEnabled, onSegmentRecorded, stopRecognition]);

    useEffect(() => {
        if (isRecording && audioEnabled) {
            startRecognition();
        } else {
            stopRecognition();
        }

        return () => {
            stopRecognition();
        };
    }, [isRecording, audioEnabled, startRecognition, stopRecognition]);

    return { isSupported };
}

