import express from "express";
import { createServer } from "node:http";
import mongoose from "mongoose";
import cors from "cors";
import path from "path";
import dotenv from "dotenv";
import { connectToSocket } from "./src/controllers/socketManagers.js";
import userRoutes from "./src/routes/users.routes.js";
import meetingRoutes from "./src/routes/meetings.routes.js";

dotenv.config();
if (!process.env.JWT_SECRET) {
    dotenv.config({ path: path.resolve(process.cwd(), "Backend", ".env") });
}

if (!process.env.JWT_SECRET) {
    console.error("FATAL ERROR: JWT_SECRET environment variable is not configured. Server refused to start.");
    process.exit(1);
}

const app = express();
const server = createServer(app);
const io = connectToSocket(server);

app.set("port", process.env.PORT || 8000);

const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
app.use(cors({
    origin: [clientUrl, "http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ limit: "5mb", extended: true }));

// Serve static uploaded avatars and files
app.use("/uploads", express.static(path.resolve("uploads")));

// Health check endpoint
app.get("/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date(), service: "RoomVerse Video Backend" });
});

app.use("/api/v1/users", userRoutes);
app.use("/api/v1/meetings", meetingRoutes);

const start = async () => {
    const mongoUri = process.env.MONGO_URI || "mongodb+srv://khushiagrawal1804_db_user:9NkrveQUFZ0FSW5i@cluster0.iqql17z.mongodb.net/test";
    try {
        const connectionDb = await mongoose.connect(mongoUri);
        console.log(`MONGO Connected DB Host: ${connectionDb.connection.host}`);
        server.listen(app.get("port"), () => {
            console.log(`Listening on PORT ${app.get("port")}`);
        });
    } catch (err) {
        console.error("MongoDB Connection Failed:", err.message);
        process.exit(1);
    }
};

start();

export { app, server, io };
