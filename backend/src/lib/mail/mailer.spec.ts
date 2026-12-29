import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
  env: {
    NODE_ENV: "production",
    SMTP_HOST: "smtp.resend.com",
    SMTP_PORT: 465,
    SMTP_SECURE: true,
    SMTP_USER: "resend",
    SMTP_PASSWORD: "fixture-only-key",
    MAIL_FROM: "Admin Starter <noreply@notify.example.test>",
  },
}));

vi.mock("nodemailer", () => ({ default: { createTransport: mocks.createTransport } }));
vi.mock("@/lib/env", () => ({ env: mocks.env }));
vi.mock("@/lib/logger", () => ({ logger: { info: mocks.info, error: mocks.error } }));

const message = {
  to: "recipient@example.test",
  subject: "Reset password",
  text: "https://example.test/auth/reset-password?token=fixture-token",
  html: "<p>fixture-token</p>",
};

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.env.NODE_ENV = "production";
  mocks.env.SMTP_PORT = 465;
  mocks.env.SMTP_SECURE = true;
  mocks.env.SMTP_USER = "resend";
  mocks.sendMail.mockReset().mockResolvedValue({ messageId: "fixture-message" });
  mocks.createTransport.mockReturnValue({ sendMail: mocks.sendMail });
});

describe("SMTP delivery", () => {
  it("uses authenticated TLS and bounded timeouts, and reports acceptance without message content", async () => {
    const { sendMail } = await import("./mailer");
    await sendMail(message);
    expect(mocks.createTransport).toHaveBeenCalledWith({
      host: "smtp.resend.com",
      port: 465,
      secure: true,
      requireTLS: true,
      dnsTimeout: 10_000,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      auth: { user: "resend", pass: "fixture-only-key" },
    });
    expect(mocks.sendMail).toHaveBeenCalledWith({ ...message, from: mocks.env.MAIL_FROM });
    expect(mocks.info).toHaveBeenCalledWith(
      { messageId: "fixture-message" },
      "Email accepted by SMTP server",
    );
  });

  it("continues to support local unauthenticated Mailpit", async () => {
    mocks.env.SMTP_USER = "";
    mocks.env.SMTP_SECURE = false;
    mocks.env.SMTP_PORT = 1025;
    const { sendMail } = await import("./mailer");
    await sendMail(message);
    expect(mocks.createTransport.mock.calls[0][0]).toMatchObject({
      secure: false,
      requireTLS: false,
    });
    expect(mocks.createTransport.mock.calls[0][0]).not.toHaveProperty("auth");
  });

  it.each(["EAUTH", "fixture-secret-in-code"])(
    "sanitizes SMTP errors and never logs credentials or a reset link (%s)",
    async (code) => {
      mocks.sendMail.mockRejectedValue(
        Object.assign(new Error(`fixture-only-key ${message.text}`), {
          code,
          response: message.text,
        }),
      );
      const { sendMail } = await import("./mailer");
      await expect(sendMail(message)).rejects.toThrow(/^Email delivery failed$/);
      expect(mocks.error).toHaveBeenCalledWith(
        { code: code === "EAUTH" ? "EAUTH" : "SMTP_ERROR" },
        "Email delivery failed",
      );
      expect(mocks.info).not.toHaveBeenCalled();
    },
  );

  it("never contacts an external mail service in the test environment", async () => {
    mocks.env.NODE_ENV = "test";
    const { sendMail } = await import("./mailer");
    await sendMail(message);
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });
});
