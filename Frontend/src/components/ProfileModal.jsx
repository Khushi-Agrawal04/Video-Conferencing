import React, { useState, useContext, useEffect } from "react";
import { AuthContext } from "../contexts/AuthContext";
import "../styles/modal.css";

const API_SERVER = "http://localhost:8000";

export default function ProfileModal({ isOpen, onClose }) {
    const { user, updateProfile, uploadUserAvatar } = useContext(AuthContext);

    const [name, setName] = useState("");
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [avatarFile, setAvatarFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState("");
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        if (user) {
            setName(user.name || "");
            setUsername(user.username || "");
            setEmail(user.email || "");
            setPreviewUrl(user.profilePicture ? (user.profilePicture.startsWith("http") ? user.profilePicture : `${API_SERVER}${user.profilePicture}`) : "");
        }
    }, [user, isOpen]);

    if (!isOpen) return null;

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setAvatarFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMessage("");
        setError("");

        try {
            if (avatarFile) {
                await uploadUserAvatar(avatarFile);
            }

            await updateProfile({
                name,
                username,
                email
            });

            setMessage("Profile updated successfully!");
            setTimeout(() => {
                onClose();
            }, 1200);
        } catch (err) {
            setError(err.response?.data?.message || err.message || "Failed to update profile");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h3>Profile Settings</h3>
                    <button className="modal-close-btn" onClick={onClose}>×</button>
                </div>

                <form onSubmit={handleSave}>
                    <div className="modal-body">
                        {/* Avatar */}
                        <div className="avatar-section">
                            {previewUrl ? (
                                <img src={previewUrl} alt="Avatar" className="avatar-preview" />
                            ) : (
                                <div className="avatar-preview">
                                    {(name || username || "U").charAt(0).toUpperCase()}
                                </div>
                            )}
                            <div>
                                <label className="avatar-upload-label">
                                    Change Picture
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleFileChange}
                                        style={{ display: "none" }}
                                    />
                                </label>
                                <p style={{ fontSize: "0.78rem", color: "#888", marginTop: 4 }}>
                                    JPG, PNG, or GIF up to 5MB
                                </p>
                            </div>
                        </div>

                        {/* Full Name */}
                        <div className="auth-field">
                            <label htmlFor="profileName">Full Name</label>
                            <input
                                id="profileName"
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                            />
                        </div>

                        {/* Username */}
                        <div className="auth-field">
                            <label htmlFor="profileUsername">Username</label>
                            <input
                                id="profileUsername"
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                required
                            />
                        </div>

                        {/* Email */}
                        <div className="auth-field">
                            <label htmlFor="profileEmail">Email</label>
                            <input
                                id="profileEmail"
                                type="email"
                                value={email}
                                placeholder="name@example.com"
                                onChange={(e) => setEmail(e.target.value)}
                            />
                        </div>

                        {error && <p className="auth-error" style={{ margin: 0 }}>{error}</p>}
                        {message && (
                            <p style={{ color: "#15803d", background: "#f0fdf4", padding: "10px 14px", borderRadius: 8, fontSize: "0.85rem", border: "1px solid #bbf7d0", margin: 0 }}>
                                {message}
                            </p>
                        )}
                    </div>

                    <div className="modal-footer">
                        <button
                            type="button"
                            className="home-nav-btn"
                            onClick={onClose}
                            disabled={loading}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="home-join-btn"
                            disabled={loading}
                        >
                            {loading ? "Saving…" : "Save Changes"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

