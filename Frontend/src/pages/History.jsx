import React, { useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { AuthContext } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useNavigate } from 'react-router-dom';
import withAuth from '../utils/withAuth';
import MeetingSummaryModal from '../components/MeetingSummaryModal';
import '../styles/history.css';

const API_SERVER = 'http://localhost:8000';

function History() {
    const { getHistoryOfUser } = useContext(AuthContext);
    const { theme, toggleTheme } = useTheme();
    const [meetings, setMeetings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    // AI Summary Modal State
    const [selectedSummary, setSelectedSummary] = useState(null);
    const [selectedMeetingCode, setSelectedMeetingCode] = useState('');
    const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
    const [summaryLoading, setSummaryLoading] = useState(false);
    const [summaryError, setSummaryError] = useState('');

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const history = await getHistoryOfUser();
                setMeetings(Array.isArray(history) ? history : []);
            } catch {
                setError('Could not load your meeting history.');
            } finally {
                setLoading(false);
            }
        };
        fetchHistory();
    }, []);

    const handleViewSummary = async (code) => {
        setSelectedMeetingCode(code);
        setIsSummaryModalOpen(true);
        setSummaryLoading(true);
        setSummaryError('');
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${API_SERVER}/api/v1/meetings/${code}/summary`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSelectedSummary(res.data.summary);
            setSummaryLoading(false);
        } catch (err) {
            setSummaryLoading(false);
            setSummaryError(err.response?.data?.message || 'Could not load summary');
        }
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    const formatTime = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
    };

    const handleRejoin = (code) => {
        navigate(`/${code}`);
    };

    return (
        <div className="hist-root">
            <nav className="hist-nav">
                <button className="hist-back-btn" onClick={() => navigate('/home')}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 12H5M12 5l-7 7 7 7" />
                    </svg>
                    Back to Home
                </button>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <button className="hist-back-btn" onClick={toggleTheme} title="Toggle theme">
                        {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
                    </button>
                    <span className="hist-brand">RoomVerse</span>
                </div>
            </nav>

            <main className="hist-main">
                <div className="hist-header">
                    <h1>Meeting History</h1>
                    <p>All the meetings you've joined are listed here.</p>
                </div>

                {loading && (
                    <div className="hist-state">
                        <p>Loading…</p>
                    </div>
                )}

                {!loading && error && (
                    <div className="hist-state hist-error">
                        <p>{error}</p>
                    </div>
                )}

                {!loading && !error && meetings.length === 0 && (
                    <div className="hist-empty">
                        <div className="hist-empty-icon">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="3" width="18" height="18" rx="2" />
                                <path d="M3 9h18M9 21V9" />
                            </svg>
                        </div>
                        <h3>No meetings yet</h3>
                        <p>When you join a meeting, it will appear here.</p>
                        <button className="hist-start-btn" onClick={() => navigate('/home')}>
                            Start a meeting
                        </button>
                    </div>
                )}

                {!loading && !error && meetings.length > 0 && (
                    <div className="hist-list">
                        {meetings.map((meeting, i) => (
                            <div key={meeting._id || i} className="hist-card">
                                <div className="hist-card-left">
                                    <div className="hist-icon">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <polygon points="23 7 16 12 23 17 23 7" />
                                            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                                        </svg>
                                    </div>
                                    <div className="hist-card-info">
                                        <span className="hist-code">{meeting.meetingCode}</span>
                                        <span className="hist-date">
                                            {formatDate(meeting.date)} · {formatTime(meeting.date)}
                                        </span>
                                    </div>
                                </div>
                                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                                    {(meeting.summaryStatus === "ready" || meeting.summary) && (
                                        <button
                                            type="button"
                                            className="hist-rejoin-btn"
                                            style={{
                                                background: "linear-gradient(135deg, #6366f1, #a855f7)",
                                                color: "#fff",
                                                border: "none",
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "5px"
                                            }}
                                            onClick={() => handleViewSummary(meeting.meetingCode)}
                                        >
                                            ✨ AI Summary
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        className="hist-rejoin-btn"
                                        onClick={() => handleRejoin(meeting.meetingCode)}
                                    >
                                        Rejoin
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>

            {/* AI Summary Modal */}
            <MeetingSummaryModal
                isOpen={isSummaryModalOpen}
                onClose={() => setIsSummaryModalOpen(false)}
                summary={selectedSummary}
                status={summaryLoading ? "loading" : (summaryError ? "failed" : "ready")}
                error={summaryError}
                meetingCode={selectedMeetingCode}
                isHost={false}
            />
        </div>
    );
}

export default withAuth(History);