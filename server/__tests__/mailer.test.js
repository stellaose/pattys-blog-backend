import { sendEmail, trySendEmail } from "../utils/mailer.js";

// ? Mock logger
jest.mock("../logger/logger.js", () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const ENV_KEYS = ["BREVO_API_KEY", "BREVO_SENDER_EMAIL", "BREVO_SENDER_NAME"];
const savedEnv = Object.fromEntries(
  ENV_KEYS.map(key => [key, process.env[key]])
);

const mail = {
  to: "ada@example.com",
  subject: "Your code",
  html: "<p>482913</p>",
  text: "482913",
};

// ~ a fake Brevo response
const brevoReplies = (status, body) =>
  jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  });

beforeEach(() => {
  process.env.BREVO_API_KEY = "test-key";
  process.env.BREVO_SENDER_EMAIL = "no-reply@pattys.test";
  delete process.env.BREVO_SENDER_NAME;
  global.fetch = brevoReplies(201, { messageId: "<abc@brevo>" });
});

afterAll(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

// # the request sent to Brevo's transactional email API
describe("sendEmail", () => {
  test("posts the email to Brevo with the API key", async () => {
    await expect(sendEmail(mail)).resolves.toEqual({
      messageId: "<abc@brevo>",
    });

    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.method).toBe("POST");
    expect(init.headers["api-key"]).toBe("test-key");
    expect(JSON.parse(init.body)).toEqual({
      sender: { email: "no-reply@pattys.test", name: "Pattys" },
      to: [{ email: "ada@example.com" }],
      subject: "Your code",
      htmlContent: "<p>482913</p>",
      textContent: "482913",
    });
  });

  // ? the contact form replies to the visitor, and a sender name can be set
  test("adds a reply-to address and a custom sender name", async () => {
    process.env.BREVO_SENDER_NAME = "Pattys Blog";

    await sendEmail({ ...mail, replyTo: "visitor@example.com" });

    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.replyTo).toEqual({ email: "visitor@example.com" });
    expect(body.sender.name).toBe("Pattys Blog");
  });

  test("throws with Brevo's status when the email is rejected", async () => {
    global.fetch = brevoReplies(401, { code: "unauthorized" });

    await expect(sendEmail(mail)).rejects.toThrow(
      "Brevo rejected the email (401)"
    );
  });

  // ! a missing setting fails loudly instead of silently dropping emails
  test.each(["BREVO_API_KEY", "BREVO_SENDER_EMAIL"])(
    "throws when %s is not set, without calling Brevo",
    async key => {
      delete process.env[key];

      await expect(sendEmail(mail)).rejects.toThrow(`Missing ${key}`);
      expect(global.fetch).not.toHaveBeenCalled();
    }
  );
});

// # the wrapper controllers use so a failed send never crashes a request
describe("trySendEmail", () => {
  test("returns true when the email is sent", async () => {
    await expect(trySendEmail(mail, "label")).resolves.toBe(true);
  });

  test("returns false instead of throwing when sending fails", async () => {
    global.fetch = brevoReplies(500, { message: "down" });

    await expect(trySendEmail(mail, "label")).resolves.toBe(false);
  });
});
