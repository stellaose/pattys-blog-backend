import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { escapeHtml } from "./escapeHtml.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const emailTemplatesDir = path.join(__dirname, "../templates/email");
const forgetPasswordEmailTemplatesDir = path.join(
  __dirname,
  "../templates/forgetPassword"
);

const signupHtmlTemplate = fs.readFileSync(
  path.join(emailTemplatesDir, "signup.html"),
  "utf8"
);
const signupStylesheet = fs.readFileSync(
  path.join(emailTemplatesDir, "signup.css"),
  "utf8"
);
const signupStyleBlock = `<style>\n${signupStylesheet}\n</style>`;

// # forget password
const forgetPasswordHtmlTemplate = fs.readFileSync(
  path.join(forgetPasswordEmailTemplatesDir, "index.html"),
  "utf8"
);
const forgetPasswordStylesheet = fs.readFileSync(
  path.join(forgetPasswordEmailTemplatesDir, "style.css"),
  "utf8"
);

const forgetPasswordStyleBlock = `<style>\n${forgetPasswordStylesheet}\n</style>`;

// & the admin emails reuse the forgot-password look
const readTemplate = folder =>
  fs.readFileSync(
    path.join(__dirname, `../templates/${folder}/index.html`),
    "utf8"
  );
const adminLoginHtmlTemplate = readTemplate("adminLogin");
const adminInviteHtmlTemplate = readTemplate("adminInvite");

export const signUpMail = (first_name, verificationCode) => ({
  subject: "Welcome to Pattys — verify your email",
  text: `Welcome to Pattys, ${first_name}. Your verification code is ${verificationCode}. It is valid for 10 minutes.`,
  html: signupHtmlTemplate
    .replace("{{EMAIL_STYLES}}", signupStyleBlock)
    .replaceAll("{{first_name}}", escapeHtml(first_name))
    .replaceAll("{{code}}", escapeHtml(verificationCode)),
});

export const forgetPasswordMail = (
  first_name,
  verificationCode,
  minutes = 10
) => ({
  subject: "Reset your Pattys password",
  text: `Hello ${first_name}, your Pattys password reset code is ${verificationCode}. It is valid for ${minutes} minutes. If you didn't ask to reset your password, ignore this email.`,
  html: forgetPasswordHtmlTemplate
    .replace("{{EMAIL_STYLES}}", forgetPasswordStyleBlock)
    .replaceAll("{{first_name}}", escapeHtml(first_name))
    .replaceAll("{{code}}", escapeHtml(verificationCode))
    .replaceAll("{{minutes}}", escapeHtml(minutes)),
});

export const adminLoginOtpMail = (first_name, verificationCode, minutes) => ({
  subject: "Your Pattys admin sign-in code",
  text: `Hello ${first_name}, your Pattys admin sign-in code is ${verificationCode}. It is valid for ${minutes} minutes. If you didn't try to sign in, change your password.`,
  html: adminLoginHtmlTemplate
    .replace("{{EMAIL_STYLES}}", forgetPasswordStyleBlock)
    .replaceAll("{{first_name}}", escapeHtml(first_name))
    .replaceAll("{{code}}", escapeHtml(verificationCode))
    .replaceAll("{{minutes}}", escapeHtml(minutes)),
});

// ? ADMIN_APP_URL (optional) adds a sign-in link
export const adminInviteMail = ({ first_name, inviter, role, password }) => {
  const loginUrl = process.env.ADMIN_APP_URL?.trim();
  const loginLink = loginUrl
    ? `<p><a href="${escapeHtml(`${loginUrl.replace(/\/$/, "")}/auth/login`)}">Sign in to the Pattys admin dashboard</a></p>`
    : "";

  return {
    subject: "You've been invited to the Pattys admin dashboard",
    text: `Hello ${first_name}, ${inviter} has invited you to the Pattys admin dashboard as ${role}. Sign in with your email address and this temporary password: ${password}. You'll be asked to choose your own password the first time you sign in.${loginUrl ? ` Sign in at ${loginUrl}` : ""}`,
    html: adminInviteHtmlTemplate
      .replace("{{EMAIL_STYLES}}", forgetPasswordStyleBlock)
      .replaceAll("{{first_name}}", escapeHtml(first_name))
      .replaceAll("{{inviter}}", escapeHtml(inviter))
      .replaceAll("{{role}}", escapeHtml(role))
      .replaceAll("{{password}}", escapeHtml(password))
      .replace("{{login_link}}", loginLink),
  };
};
