import httpStatus from "http-status";
import { User } from "../models/user.model.js";
import { Meeting } from "../models/meeting.model.js";
import bcrypt from "bcrypt";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { sendResetEmail } from "../utils/mailer.js";

const generateToken = (user) => {
    return jwt.sign(
        { id: user._id, username: user.username },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );
};

export const register = async (req, res) => {
    const { name, username, password, email } = req.body;

    if (!name || !username || !password) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Name, username, and password are required" });
    }

    try {
        const normalizedUsername = username.trim().toLowerCase();
        const existingUser = await User.findOne({ username: normalizedUsername });
        if (existingUser) {
            return res.status(httpStatus.CONFLICT).json({ message: "Username already exists" });
        }

        if (email) {
            const existingEmail = await User.findOne({ email: email.trim().toLowerCase() });
            if (existingEmail) {
                return res.status(httpStatus.CONFLICT).json({ message: "Email is already registered" });
            }
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User({
            name: name.trim(),
            username: normalizedUsername,
            email: email ? email.trim().toLowerCase() : "",
            password: hashedPassword
        });

        await newUser.save();
        const token = generateToken(newUser);
        newUser.token = token;
        await newUser.save();

        return res.status(httpStatus.CREATED).json({
            message: "User registered successfully",
            token,
            user: {
                id: newUser._id,
                name: newUser.name,
                username: newUser.username,
                email: newUser.email,
                profilePicture: newUser.profilePicture
            }
        });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Registration error: ${e.message || e}` });
    }
};

export const login = async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Please provide both username and password" });
    }

    try {
        const normalizedUsername = username.trim().toLowerCase();
        const user = await User.findOne({
            $or: [{ username: normalizedUsername }, { email: normalizedUsername }]
        });

        if (!user) {
            return res.status(httpStatus.NOT_FOUND).json({ message: "Invalid username or password" });
        }

        const isPasswordCorrect = await bcrypt.compare(password, user.password);
        if (!isPasswordCorrect) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid username or password" });
        }

        const token = generateToken(user);
        user.token = token;
        await user.save();

        return res.status(httpStatus.OK).json({
            token,
            message: "Login successful",
            user: {
                id: user._id,
                name: user.name,
                username: user.username,
                email: user.email,
                profilePicture: user.profilePicture
            }
        });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Login error: ${e.message || e}` });
    }
};

export const getProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select("-password -resetPasswordToken -resetPasswordExpires");
        if (!user) {
            return res.status(httpStatus.NOT_FOUND).json({ message: "User not found" });
        }
        return res.status(httpStatus.OK).json({ user });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Profile fetch error: ${e.message || e}` });
    }
};

export const updateProfile = async (req, res) => {
    const { name, email, username } = req.body;

    try {
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(httpStatus.NOT_FOUND).json({ message: "User not found" });
        }

        if (username && username.trim().toLowerCase() !== user.username) {
            const exists = await User.findOne({ username: username.trim().toLowerCase() });
            if (exists) {
                return res.status(httpStatus.CONFLICT).json({ message: "Username already in use" });
            }
            user.username = username.trim().toLowerCase();
        }

        if (email !== undefined) {
            const normalizedEmail = email.trim().toLowerCase();
            if (normalizedEmail && normalizedEmail !== user.email) {
                const exists = await User.findOne({ email: normalizedEmail });
                if (exists) {
                    return res.status(httpStatus.CONFLICT).json({ message: "Email already in use" });
                }
            }
            user.email = normalizedEmail;
        }

        if (name) {
            user.name = name.trim();
        }

        await user.save();

        return res.status(httpStatus.OK).json({
            message: "Profile updated successfully",
            user: {
                id: user._id,
                name: user.name,
                username: user.username,
                email: user.email,
                profilePicture: user.profilePicture
            }
        });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Profile update error: ${e.message || e}` });
    }
};

export const updateAvatar = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "No image file uploaded" });
        }

        const avatarUrl = `/uploads/avatars/${req.file.filename}`;
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(httpStatus.NOT_FOUND).json({ message: "User not found" });
        }

        user.profilePicture = avatarUrl;
        await user.save();

        return res.status(httpStatus.OK).json({
            message: "Avatar updated successfully",
            profilePicture: avatarUrl
        });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Avatar upload error: ${e.message || e}` });
    }
};

export const forgotPassword = async (req, res) => {
    const { emailOrUsername } = req.body;

    if (!emailOrUsername) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Please provide an email or username" });
    }

    try {
        const query = emailOrUsername.trim().toLowerCase();
        const user = await User.findOne({
            $or: [{ email: query }, { username: query }]
        });

        if (!user) {
            return res.status(httpStatus.OK).json({
                message: "If that account exists, a password reset link has been dispatched."
            });
        }

        const resetToken = crypto.randomBytes(32).toString("hex");
        const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");

        user.resetPasswordToken = hashedToken;
        user.resetPasswordExpires = Date.now() + 60 * 60 * 1000; // 1 hour
        await user.save();

        const recipientEmail = user.email || `${user.username}@placeholder.local`;
        const emailResult = await sendResetEmail(
            recipientEmail,
            resetToken,
            process.env.CLIENT_URL || "http://localhost:5173"
        );

        return res.status(httpStatus.OK).json({
            message: "If that account exists, a password reset link has been dispatched.",
            debugResetUrl: process.env.NODE_ENV === "development" ? emailResult.resetUrl : undefined
        });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Forgot password error: ${e.message || e}` });
    }
};

export const resetPassword = async (req, res) => {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Reset token and new password are required" });
    }

    if (newPassword.length < 6) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Password must be at least 6 characters" });
    }

    try {
        const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Password reset token is invalid or has expired" });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        return res.status(httpStatus.OK).json({ message: "Password has been successfully reset. You can now login." });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Password reset error: ${e.message || e}` });
    }
};

export const getUserHistory = async (req, res) => {
    try {
        let username = req.user?.username;

        if (!username && req.query.token) {
            const user = await User.findOne({ token: req.query.token });
            if (user) username = user.username;
        }

        if (!username) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "User identification required" });
        }

        const meetings = await Meeting.find({ user_id: username }).sort({ date: -1 });
        return res.status(httpStatus.OK).json(meetings);
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Error fetching history: ${e.message || e}` });
    }
};

export const addToHistory = async (req, res) => {
    const { meeting_code, token } = req.body;

    if (!meeting_code) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Meeting code is required" });
    }

    try {
        let username = req.user?.username;

        if (!username && token) {
            const user = await User.findOne({ token: token });
            if (user) username = user.username;
        }

        if (!username) {
            username = "guest";
        }

        const newMeeting = new Meeting({
            user_id: username,
            meetingCode: meeting_code,
            date: new Date()
        });

        await newMeeting.save();
        return res.status(httpStatus.CREATED).json({ message: "Added code to history", meeting: newMeeting });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Error adding to history: ${e.message || e}` });
    }
};
