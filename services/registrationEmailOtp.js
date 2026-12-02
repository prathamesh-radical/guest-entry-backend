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

export async function sendRegistrationEmailOtp(email, otp, firstName) {
    const apiKey = process.env.BREVO_API_KEY?.trim() || process.env.API_KEY?.trim();
    const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();

    if (!apiKey || !senderEmail) {
        throw new Error("Email verification is not configured on the server.");
    }

    const senderName = process.env.BREVO_SENDER_NAME || "Entry Book Visitor Management";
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
                subject: `Verify your email address for ${appName}`,
                htmlContent: `<html><body><p>Hello ${escapeHtml(greeting)},</p><p>We received a request to verify your email address for your ${escapeHtml(appName)} account.</p><p>Please use the verification code below to confirm your email address:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${otp}</p><p>This code is valid for <strong>10 minutes</strong>. Enter this code in the app to complete your email verification.</p><p><strong>Security Reminder:</strong></p><ul><li>Do not share this verification code with anyone.</li><li>If you didn't request this verification, you can safely ignore this email.</li></ul><p>Thank you!</p><p>Best regards,<br><strong>The ${escapeHtml(appName)} Team</strong></p></body></html>`,
                textContent: `Hello ${greeting},\n\nWe received a request to verify your email address for your ${appName} account.\n\nPlease use the verification code below to confirm your email address:\n\n# ${otp}\nThis code is valid for 10 minutes. Enter this code in the app to complete your email verification.\n\nSecurity Reminder:\n- Do not share this verification code with anyone.\n- If you didn't request this verification, you can safely ignore this email.\n\nThank you!\n\nBest regards,\nThe ${appName} Team`,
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
            console.warn("Could not read Brevo OTP email error details:", error);
        }
        throw new Error(`Brevo rejected the OTP email with HTTP ${response.status}${providerMessage ? `: ${providerMessage}` : ""}.`);
    }
}
