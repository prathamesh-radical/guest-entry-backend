import dotenv from "dotenv";

dotenv.config();

const BREVO_EMAIL_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const BREVO_CONTACTS_ENDPOINT = "https://api.brevo.com/v3/contacts";

function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;",
    })[character]);
}

function formatWhatsAppNumber(phone, countryCode) {
    const rawPhone = String(phone || "").trim();
    const phoneDigits = rawPhone.replace(/\D/g, "");
    const callingCode = String(countryCode || "").replace(/\D/g, "");

    if (!phoneDigits) {
        return "";
    }

    let internationalDigits;
    if (rawPhone.startsWith("+")) {
        internationalDigits = phoneDigits;
    } else if (rawPhone.startsWith("00")) {
        internationalDigits = phoneDigits.slice(2);
    } else if (callingCode) {
        internationalDigits = `${callingCode}${phoneDigits}`;
    } else {
        return "";
    }

    return /^[1-9]\d{7,14}$/.test(internationalDigits)
        ? internationalDigits
        : "";
}

async function getBrevoErrorDetails(response) {
    try {
        const body = await response.json();
        const code = typeof body?.code === "string" ? body.code : "";
        const message = typeof body?.message === "string" ? body.message : "";
        return [code, message].filter(Boolean).join(": ");
    } catch (error) {
        console.log("Could not read Brevo error details:", error);
        return "";
    }
}

export async function sendFirstLoginWelcomeEmail(user) {
    const apiKey = process.env.BREVO_API_KEY?.trim() || process.env.API_KEY?.trim();
    const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
    const rawUserListId = process.env.BREVO_USER_LIST_ID?.trim();
    const userListId = Number(rawUserListId);
    if (!apiKey || !senderEmail || !rawUserListId) {
        console.log(
            `Brevo signup sync is not configured. Missing: ${[
                !apiKey && "API_KEY (or BREVO_API_KEY)",
                !senderEmail && "BREVO_SENDER_EMAIL",
                !rawUserListId && "BREVO_USER_LIST_ID",
            ].filter(Boolean).join(", ")}.`
        );
        return;
    }

    if (!Number.isSafeInteger(userListId) || userListId <= 0) {
        console.log("BREVO_USER_LIST_ID must be a positive integer.");
        return;
    }

    const whatsappNumber = formatWhatsAppNumber(user.phone_no, user.country_code);
    const attributes = {
        FIRSTNAME: String(user.first_name || "").trim(),
        LASTNAME: String(user.last_name || "").trim(),
        ...(whatsappNumber ? { WHATSAPP: whatsappNumber } : {}),
        ...(user.country ? { COUNTRY: String(user.country) } : {}),
    };

    const contactsController = new AbortController();
    const contactsTimeout = setTimeout(() => contactsController.abort(), 10000);

    try {
        const sendContact = (contactAttributes) => fetch(BREVO_CONTACTS_ENDPOINT, {
            method: "POST",
            headers: {
                accept: "application/json",
                "api-key": apiKey,
                "content-type": "application/json",
            },
            body: JSON.stringify({
                email: user.email,
                attributes: contactAttributes,
                listIds: [userListId],
                updateEnabled: true,
            }),
            signal: contactsController.signal,
        });

        let contactsResponse = await sendContact(attributes);
        if (!contactsResponse.ok) {
            const providerError = await getBrevoErrorDetails(contactsResponse);
            if (
                whatsappNumber &&
                /invalid whatsapp number/i.test(providerError)
            ) {
                const attributesWithoutWhatsApp = { ...attributes };
                delete attributesWithoutWhatsApp.WHATSAPP;
                console.warn("Brevo rejected the WhatsApp number; retrying contact sync without the WHATSAPP attribute.");
                contactsResponse = await sendContact(attributesWithoutWhatsApp);
                if (!contactsResponse.ok) {
                    const retryError = await getBrevoErrorDetails(contactsResponse);
                    console.log(
                        `Brevo rejected the contact-list retry with HTTP ${contactsResponse.status}${retryError ? `: ${retryError}` : ""}.`
                    );
                    return;
                }
            } else {
                console.log(
                    `Brevo rejected the contact-list request with HTTP ${contactsResponse.status}${providerError ? `: ${providerError}` : ""}.`
                );
                return;
            }
        }

        console.info("Brevo contact added to the configured user list.");
    } catch (error) {
        console.log("Brevo contact-list request failed:", error);
        return;
    } finally {
        clearTimeout(contactsTimeout);
    }

    const firstName = String(user.first_name || "").trim();
    const recipientName = [firstName, user.last_name].filter(Boolean).join(" ");
    const greeting = firstName || "there";
    const senderName = process.env.BREVO_SENDER_NAME || "Entry Book Visitor Management";

    const message = {
        sender: {
            email: senderEmail,
            name: senderName,
        },
        to: [{
            email: user.email,
            ...(recipientName ? { name: recipientName } : {}),
        }],
        subject: "Welcome to Entry Book Visitor Management!",
        htmlContent: `<html><body><p>Hello ${escapeHtml(greeting)},</p><p>Welcome to <strong>Entry Book Visitor Management!</strong></p><p>We're excited to have you on board. Your account has been successfully created, and your secure guest management journey starts here.</p><p>With Entry Book Visitor Management, you can manage apartments, flats, and visitor entries from one place.</p><p>We're here to help you stay organized and keep your property secure.</p><p><strong>Let's make guest management easier than ever!</strong></p><p>Best Regards,<br><strong>Team Entry Book Visitor Management</strong></p></body></html>`,
        textContent: `Hello ${greeting},\n\nWelcome to Entry Book Visitor Management!\n\nWe're excited to have you on board. Your account has been successfully created, and your secure guest management journey starts here.\n\nWith Entry Book Visitor Management, you can manage apartments, flats, and visitor entries from one place.\n\nWe're here to help you stay organized and keep your property secure.\n\nLet's make guest management easier than ever!\n\nBest Regards,\nTeam Entry Book Visitor Management`,
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
        const response = await fetch(BREVO_EMAIL_ENDPOINT, {
            method: "POST",
            headers: {
                accept: "application/json",
                "api-key": apiKey,
                "content-type": "application/json",
            },
            body: JSON.stringify(message),
            signal: controller.signal,
        });

        if (!response.ok) {
            const providerError = await getBrevoErrorDetails(response);
            console.log(
                `Brevo rejected the welcome email with HTTP ${response.status}${providerError ? `: ${providerError}` : ""}.`
            );
            return;
        }

        console.info("Brevo accepted the first-login welcome email.");
    } catch (error) {
        console.log("Brevo welcome email request failed:", error);
    } finally {
        clearTimeout(timeout);
    }
}
