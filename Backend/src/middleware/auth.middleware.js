import jwt from "jsonwebtoken";
import httpStatus from "http-status";
import { User } from "../models/user.model.js";

export const authenticateToken = async (req, res, next) => {
    let token = null;

    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
        token = req.headers.authorization.split(" ")[1];
    } else if (req.query?.token) {
        token = req.query.token;
    } else if (req.body?.token) {
        token = req.body.token;
    }

    if (!token) {
        return res.status(httpStatus.UNAUTHORIZED).json({ message: "Authentication token is required" });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select("-password");

        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "User not found or token invalid" });
        }

        req.user = user;
        next();
    } catch (err) {
        return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid or expired authentication token" });
    }
};

export const verifySocketToken = (token) => {
    if (!token) return null;
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        return decoded;
    } catch {
        return null;
    }
};

