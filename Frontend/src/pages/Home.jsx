import React, { useContext, useState } from 'react';
import axios from 'axios';
import withAuth from '../utils/withAuth';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import ProfileModal from '../components/ProfileModal';
import { generateMeetingCode } from '../utils/meetingId';
import '../styles/home.css';

const API_SERVER = 'http://localhost:8000';

function HomeComponent() {
    const navigate = useNavigate();
    const [meetingCode, setMeetingCode] = useState('');
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const { user, addToUserHistory, handleLogout } = useContext(AuthContext);
    const { theme, toggleTheme } = useTheme();

    const handleCreateNewMeeting = async () => {
        const newCode = generateMeetingCode();
        const token = localStorage.getItem("token");
        try {
            await axios.post(
                "http://localhost:8000/api/v1/meetings/create",
                { code: newCode },
                { headers: { Authorization: `Bearer ${token}` } }
            );
        } catch (err) {
            console.error("Meeting creation error:", err);
        }
        try {
            await addToUserHistory(newCode);
        } catch {
            // non-blocking
        }
        navigate(`/${newCode}`);
    };

    const handleJoinVideoCall = async () => {
        if (!meetingCode.trim()) return;
        const cleanCode = meetingCode.trim().toLowerCase();
        try {
            await addToUserHistory(cleanCode);
        } catch {
            // non-blocking
        }
        navigate(`/${cleanCode}`);
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') handleJoinVideoCall();
    };

    const userInitial = (user?.name || user?.username || 'U').charAt(0).toUpperCase();
    const avatarSrc = user?.profilePicture ? (user.profilePicture.startsWith('http') ? user.profilePicture : `${API_SERVER}${user.profilePicture}`) : null;

    return (
        <div className="home-root">
            {/* Navbar */}
            <nav className="home-nav">
                <span className="home-brand" style={{ cursor: 'pointer' }} onClick={() => navigate('/home')}>
                    RoomVerse
                </span>
                <div className="home-nav-actions">
                    {/* User profile pill */}
                    <button className="user-badge-nav" onClick={() => setIsProfileOpen(true)} title="Profile settings">
                        {avatarSrc ? (
                            <img src={avatarSrc} alt="Avatar" className="user-nav-avatar" />
                        ) : (
                            <div className="user-nav-avatar">{userInitial}</div>
                        )}
                        <span className="user-nav-name">{user?.name || user?.username || 'Profile'}</span>
                    </button>

                    <button className="home-nav-btn" onClick={toggleTheme} title="Toggle theme">
                        {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
                    </button>

                    <button className="home-nav-btn" onClick={() => navigate('/history')}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                            <path d="M3 3v5h5" />
                            <path d="M12 7v5l4 2" />
                        </svg>
                        History
                    </button>

                    <button className="home-nav-btn home-logout-btn" onClick={handleLogout}>
                        Logout
                    </button>
                </div>
            </nav>

            {/* Main content */}
            <main className="home-main">
                <div className="home-content">
                    <div style={{ marginBottom: '18px' }}>
                        <span style={{ fontSize: '0.88rem', fontWeight: 500, color: '#666', background: '#eef2f6', padding: '6px 14px', borderRadius: '20px' }}>
                            Welcome back, {user?.name || user?.username || 'User'} 👋
                        </span>
                    </div>

                    <h1 className="home-title">Simple, Reliable Video Meetings</h1>
                    <p className="home-subtitle">
                        Create an instant meeting or join an existing session with high quality WebRTC streaming.
                    </p>

                    {/* Quick Action: New Meeting */}
                    <div style={{ marginBottom: '24px' }}>
                        <button
                            type="button"
                            className="home-join-btn"
                            style={{
                                width: '100%',
                                padding: '14px',
                                fontSize: '1rem',
                                background: '#111',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '10px'
                            }}
                            onClick={handleCreateNewMeeting}
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: 20, height: 20 }}>
                                <polygon points="23 7 16 12 23 17 23 7" />
                                <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                            </svg>
                            New Meeting
                        </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0', color: '#aaa', fontSize: '0.85rem' }}>
                        <div style={{ flex: 1, height: 1, background: '#e5e5e5' }} />
                        <span>OR JOIN EXISTING</span>
                        <div style={{ flex: 1, height: 1, background: '#e5e5e5' }} />
                    </div>

                    {/* Join box */}
                    <div className="home-join-box">
                        <input
                            type="text"
                            className="home-input"
                            placeholder="Enter meeting code (e.g. abc-defg-hij)"
                            value={meetingCode}
                            onChange={(e) => setMeetingCode(e.target.value)}
                            onKeyDown={handleKeyDown}
                        />
                        <button
                            className="home-join-btn"
                            onClick={handleJoinVideoCall}
                            disabled={!meetingCode.trim()}
                        >
                            Join
                        </button>
                    </div>

                    <p className="home-hint">
                        Meeting links look like: <span style={{ color: '#444', fontWeight: 500 }}>roomverse.app/abc-defg-hij</span>
                    </p>
                </div>
            </main>

            {/* Profile Modal */}
            <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
        </div>
    );
}

export default withAuth(HomeComponent);
