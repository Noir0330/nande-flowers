import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

/** SMTP transport; local mail is captured by Mailpit on port 8026. */
export type MailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    // Authenticated SMTP must never fall back to sending credentials without TLS.
    requireTLS: Boolean(env.SMTP_USER),
    dnsTimeout: 10_000,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } } : {}),
  });
  return transporter;
}

export async function sendMail(input: MailInput): Promise<void> {
  if (env.NODE_ENV === "test") return;

  try {
    const info = await getTransporter().sendMail({
      from: env.MAIL_FROM,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    logger.info({ messageId: info.messageId }, "Email accepted by SMTP server");
  } catch (error) {
    // SMTP responses/errors can contain addresses, credentials or message content.
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    const safeCode =
      typeof code === "string" &&
      ["EAUTH", "ECONNECTION", "ESOCKET", "ETIMEDOUT", "EDNS", "ETLS", "EENVELOPE"].includes(code)
        ? code
        : "SMTP_ERROR";
    logger.error({ code: safeCode }, "Email delivery failed");
    throw new Error("Email delivery failed");
  }
}
