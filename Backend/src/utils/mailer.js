import nodemailer from "nodemailer";

export const sendResetEmail = async (toEmail, resetToken, hostUrl = "http://localhost:5173") => {
    const resetUrl = `${hostUrl}/auth?resetToken=${resetToken}`;

    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    console.log(`[PASSWORD RESET] Token generated for ${toEmail}: ${resetToken}`);
    console.log(`[PASSWORD RESET] Reset link: ${resetUrl}`);

    if (!user || !pass) {
        return {
            sent: false,
            message: "SMTP credentials not configured. Reset link logged to server console.",
            resetUrl,
            resetToken
        };
    }

    try {
        const transporter = nodemailer.createTransport({
            host: host || "smtp.gmail.com",
            port: parseInt(process.env.SMTP_PORT || "587"),
            secure: process.env.SMTP_PORT === "465",
            auth: { user, pass }
        });

        await transporter.sendMail({
            from: process.env.EMAIL_FROM || '"RoomVerse" <no-reply@roomverse.com>',
            to: toEmail,
            subject: "Reset your RoomVerse Password",
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                    <h2 style="color: #111;">RoomVerse Password Reset</h2>
                    <p>You requested a password reset for your RoomVerse account.</p>
                    <p>Please click the button below to reset your password. This link is valid for 1 hour.</p>
                    <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background-color: #111; color: #fff; text-decoration: none; border-radius: 6px; margin: 16px 0;">Reset Password</a>
                    <p style="color: #666; font-size: 14px;">If you did not request this, you can safely ignore this email.</p>
                </div>
            `
        });

        return { sent: true, resetUrl };
    } catch (err) {
        console.error("Failed to send reset email:", err.message);
        return { sent: false, error: err.message, resetUrl };
    }
};

