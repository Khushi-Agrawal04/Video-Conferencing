import mongoose, { Schema } from "mongoose";

const userSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        username: { type: String, required: true, unique: true, trim: true, lowercase: true },
        email: { type: String, trim: true, lowercase: true, default: "" },
        password: { type: String, required: true },
        profilePicture: { type: String, default: "" },
        resetPasswordToken: { type: String },
        resetPasswordExpires: { type: Date },
        token: { type: String }
    },
    { timestamps: true }
);

const User = mongoose.model("User", userSchema);

export { User };
