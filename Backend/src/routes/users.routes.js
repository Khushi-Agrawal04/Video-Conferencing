import { Router } from "express";
import {
    addToHistory,
    getUserHistory,
    login,
    register,
    getProfile,
    updateProfile,
    updateAvatar,
    forgotPassword,
    resetPassword
} from "../controllers/user.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";
import { uploadAvatar } from "../middleware/upload.middleware.js";

const router = Router();

// Public auth routes
router.post("/login", login);
router.post("/register", register);
router.post("/forgot_password", forgotPassword);
router.post("/reset_password", resetPassword);

// Protected profile routes
router.get("/profile", authenticateToken, getProfile);
router.put("/profile", authenticateToken, updateProfile);
router.post("/avatar", authenticateToken, uploadAvatar.single("avatar"), updateAvatar);

// Activity / History routes (supports header token or query/body fallback)
router.get("/get_all_activity", (req, res, next) => {
    // If bearer token or query token is provided, verify
    if (req.headers.authorization || req.query.token) {
        return authenticateToken(req, res, next);
    }
    next();
}, getUserHistory);

router.post("/add_to_activity", (req, res, next) => {
    if (req.headers.authorization || req.body.token) {
        return authenticateToken(req, res, next);
    }
    next();
}, addToHistory);

export default router;
