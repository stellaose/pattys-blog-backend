import dotenv from "dotenv";
import logger from "../logger/logger.js";

dotenv.config({ quiet: true });

// Brevo transactional email API: https://developers.brevo.com/reference/sendtransacemail
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";
const SEND_TIMEOUT_MS = 10_000;

// ! needs BREVO_API_KEY and BREVO_SENDER_EMAIL (a sender verified in Brevo);
// BREVO_SENDER_NAME is optional
const getSender = () => {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const email = process.env.BREVO_SENDER_EMAIL?.trim();

  if (!apiKey) throw new Error("Missing BREVO_API_KEY env var");
  if (!email) throw new Error("Missing BREVO_SENDER_EMAIL env var");

  return {
    apiKey,
    sender: { email, name: process.env.BREVO_SENDER_NAME?.trim() || "Pattys" },
  };
};

// > sends one email; throws when Brevo is not configured or rejects it
export async function sendEmail({ to, subject, html, text, replyTo }) {
  const { apiKey, sender } = getSender();
  const recipients = (Array.isArray(to) ? to : [to]).map(email => ({ email }));

  const response = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender,
      to: recipients,
      subject,
      htmlContent: html,
      textContent: text,
      ...(replyTo && { replyTo: { email: replyTo } }),
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Brevo rejected the email (${response.status}) ${detail}`);
  }

  // * { messageId }
  return response.json();
}

// ~ for flows that must not crash when mail fails: logs and returns false
export async function trySendEmail(mail, label) {
  try {
    await sendEmail(mail);
    return true;
  } catch (error) {
    logger.error(`Email not sent::${label}`, error.message);
    return false;
  }
}
