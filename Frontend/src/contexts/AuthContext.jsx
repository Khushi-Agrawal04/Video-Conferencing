import { createContext, useContext, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import httpStatus from "http-status";

export const AuthContext = createContext({});

const API_BASE = "http://localhost:8000/api/v1/users";

export const client = axios.create({
    baseURL: API_BASE
});

// Request interceptor to attach Authorization header
client.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => Promise.reject(error));

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => {
        try {
            const saved = localStorage.getItem("user");
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    // Fetch user profile on initial load if token exists
    useEffect(() => {
        const fetchUserProfile = async () => {
            const token = localStorage.getItem("token");
            if (!token) {
                setLoading(false);
                return;
            }

            try {
                const res = await client.get("/profile");
                if (res.data?.user) {
                    setUser(res.data.user);
                    localStorage.setItem("user", JSON.stringify(res.data.user));
                }
            } catch (err) {
                // If token expired or invalid, clear session
                if (err.response?.status === 401) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("user");
                    setUser(null);
                }
            } finally {
                setLoading(false);
            }
        };

        fetchUserProfile();
    }, []);

    const handleRegister = async (name, username, password, email = "") => {
        try {
            const res = await client.post("/register", {
                name,
                username,
                password,
                email
            });

            if (res.data?.token) {
                localStorage.setItem("token", res.data.token);
                if (res.data.user) {
                    setUser(res.data.user);
                    localStorage.setItem("user", JSON.stringify(res.data.user));
                }
            }
            return res.data;
        } catch (err) {
            throw err;
        }
    };

    const handleLogin = async (username, password) => {
        try {
            const res = await client.post("/login", {
                username,
                password
            });

            if (res.status === httpStatus.OK && res.data?.token) {
                localStorage.setItem("token", res.data.token);
                if (res.data.user) {
                    setUser(res.data.user);
                    localStorage.setItem("user", JSON.stringify(res.data.user));
                }
                return res.data;
            }
            return res.data;
        } catch (err) {
            throw err;
        }
    };

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
        navigate("/auth");
    };

    const updateProfile = async (profileData) => {
        try {
            const res = await client.put("/profile", profileData);
            if (res.data?.user) {
                setUser(res.data.user);
                localStorage.setItem("user", JSON.stringify(res.data.user));
            }
            return res.data;
        } catch (err) {
            throw err;
        }
    };

    const uploadUserAvatar = async (file) => {
        try {
            const formData = new FormData();
            formData.append("avatar", file);
            const res = await client.post("/avatar", formData, {
                headers: { "Content-Type": "multipart/form-data" }
            });

            if (res.data?.profilePicture) {
                setUser((prev) => {
                    const updated = { ...prev, profilePicture: res.data.profilePicture };
                    localStorage.setItem("user", JSON.stringify(updated));
                    return updated;
                });
            }
            return res.data;
        } catch (err) {
            throw err;
        }
    };

    const forgotPassword = async (emailOrUsername) => {
        try {
            const res = await client.post("/forgot_password", { emailOrUsername });
            return res.data;
        } catch (err) {
            throw err;
        }
    };

    const resetPassword = async (token, newPassword) => {
        try {
            const res = await client.post("/reset_password", { token, newPassword });
            return res.data;
        } catch (err) {
            throw err;
        }
    };

    const getHistoryOfUser = async () => {
        try {
            const res = await client.get("/get_all_activity");
            return res.data;
        } catch (err) {
            throw err;
        }
    };

    const addToUserHistory = async (meetingCode) => {
        try {
            const res = await client.post("/add_to_activity", {
                meeting_code: meetingCode
            });
            return res.data;
        } catch (err) {
            throw err;
        }
    };

    const data = {
        user,
        userData: user,
        setUser,
        loading,
        handleRegister,
        handleLogin,
        handleLogout,
        updateProfile,
        uploadUserAvatar,
        forgotPassword,
        resetPassword,
        getHistoryOfUser,
        addToUserHistory
    };

    return (
        <AuthContext.Provider value={data}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
