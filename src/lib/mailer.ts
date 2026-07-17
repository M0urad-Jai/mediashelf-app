import nodemailer, { Transporter } from "nodemailer";

/**
 * Thin wrapper around a single SMTP transport, pointed at the self-hosted
 * mail server in docker-compose.yml (service name `mailserver`, a
 * boky/postfix container — see README's "Email" section) rather than a
 * third-party provider like SendGrid or Mailgun.
 *
 * Configured entirely through env vars so the same code works against:
 *  - the local docker-compose mailserver during development
 *  - a real production relay (set SMTP_HOST/PORT/USER/PASS to point at
 *    whatever's actually reachable from prod)
 */

let cachedTransport: Transporter | null = null;

function getTransport(): Transporter {
  if (cachedTransport) return cachedTransport;

  const host = process.env.SMTP_HOST || "localhost";
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === "true"; // true for port 465, false for 587/25 (STARTTLS or plain)
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  cachedTransport = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user && pass ? { user, pass } : undefined,
    // The local postfix container has no cert an outside CA would vouch
    // for, so don't reject it in dev — only enforce a real chain in prod.
    tls: { rejectUnauthorized: process.env.NODE_ENV === "production" },
  });
  return cachedTransport;
}

export async function sendMail(opts: { to: string; subject: string; text: string; html: string }): Promise<void> {
  const from = process.env.MAIL_FROM || '"MediaShelf" <no-reply@mediashelf.local>';
  const transport = getTransport();
  await transport.sendMail({ from, to: opts.to, subject: opts.subject, text: opts.text, html: opts.html });
}
