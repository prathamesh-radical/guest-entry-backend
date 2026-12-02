import dotenv from "dotenv";

dotenv.config();

const BREVO_EMAIL_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;",
    })[character]);
}

export async function sendPasswordResetOtp(email, otp, firstName) {
    const apiKey = process.env.BREVO_API_KEY?.trim() || process.env.API_KEY?.trim();
    const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
    if (!apiKey || !senderEmail) {
        throw new Error("Password reset email is not configured on the server.");
    }

    const senderName = process.env.BREVO_SENDER_NAME?.trim() || "Entry Book Visitor Management";
    const appName = process.env.BREVO_APP_NAME?.trim() || "Entry Book Visitor Management";
    const greeting = String(firstName || "there").trim() || "there";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let response;

    try {
        response = await fetch(BREVO_EMAIL_ENDPOINT, {
            method: "POST",
            headers: {
                accept: "application/json",
                "api-key": apiKey,
                "content-type": "application/json",
            },
            body: JSON.stringify({
                sender: { email: senderEmail, name: senderName },
                to: [{ email }],
                subject: `Password reset code for ${appName}`,
                htmlContent: `<html><body><p>Hello ${escapeHtml(greeting)},</p><p>We received a request to reset the password for your ${escapeHtml(appName)} account.</p><p>To proceed with resetting your password, please use the verification code below:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${otp}</p><p>This code is valid for <strong>10 minutes</strong>. Enter this code in the app to verify your identity and create a new password.</p><p><strong>Security Reminder:</strong></p><ul><li>Never share this verification code with anyone.</li><li>If you didn't request a password reset, please ignore this email. Your current password will remain unchanged.</li></ul><p>Thank you for using ${escapeHtml(appName)}!</p><p>Best regards,<br><strong>The ${escapeHtml(appName)} Team</strong></p></body></html>`,
                textContent: `Hello ${greeting},\n\nWe received a request to reset the password for your ${appName} account.\n\nTo proceed with resetting your password, please use the verification code below:\n\n${otp}\nThis code is valid for 10 minutes. Enter this code in the app to verify your identity and create a new password.\n\nSecurity Reminder:\n- Never share this verification code with anyone.\n- If you didn't request a password reset, please ignore this email. Your current password will remain unchanged.\n\nThank you for using ${appName}!\n\nBest regards,\nThe ${appName} Team`,
            }),
            signal: controller.signal,
        });
    } finally {
        clearTimeout(timeout);
    }

    if (!response.ok) {
        let providerMessage = "";
        try {
            const body = await response.json();
            providerMessage = typeof body?.message === "string" ? body.message : "";
        } catch (error) {
            console.warn("Could not read Brevo password reset email error details:", error);
        }
        throw new Error(`Brevo rejected the password reset email with HTTP ${response.status}${providerMessage ? `: ${providerMessage}` : ""}.`);
    }
}
