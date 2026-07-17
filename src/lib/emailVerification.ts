import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendMail } from "@/lib/mailer";

const TOKEN_BYTES = 32;
const TOKEN_TTL_HOURS = 24;
const RESEND_COOLDOWN_MS = 60_000; // one resend per minute, to keep this from being a spam vector

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Mints a fresh single-use token for a user, invalidating any prior
 * outstanding one so a re-sent email is always the only valid link.
 * Returns the raw token — only its hash is persisted.
 */
async function createVerificationToken(userId: string): Promise<string> {
  const token = crypto.randomBytes(TOKEN_BYTES).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + TOKEN_TTL_HOURS * 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.emailVerificationToken.deleteMany({ where: { userId, usedAt: null } }),
    prisma.emailVerificationToken.create({ data: { userId, tokenHash, expiresAt } }),
  ]);

  return token;
}

function verificationEmailBody(link: string, name: string | null) {
  const greeting = name ? `Hi ${name},` : "Hi,";
  const text = `${greeting}\n\nConfirm your email address for MediaShelf by opening this link:\n${link}\n\nThis link expires in ${TOKEN_TTL_HOURS} hours and can only be used once. If you didn't create a MediaShelf account, you can safely ignore this email.`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
      <p>${greeting}</p>
      <p>Confirm your email address for MediaShelf to finish setting up your account.</p>
      <p style="margin: 28px 0;">
        <a href="${link}" style="background: #6d5ef8; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
          Verify email address
        </a>
      </p>
      <p style="color: #666; font-size: 13px;">Or paste this link into your browser:<br><span style="word-break: break-all;">${link}</span></p>
      <p style="color: #888; font-size: 12px; margin-top: 24px;">This link expires in ${TOKEN_TTL_HOURS} hours and can only be used once. If you didn't create a MediaShelf account, you can safely ignore this email.</p>
    </div>
  `;
  return { text, html };
}

/** Generates a token and emails the verification link. `email` must already be decrypted plaintext. */
export async function sendVerificationEmail(user: { id: string; email: string; name: string | null }): Promise<void> {
  const token = await createVerificationToken(user.id);
  const baseUrl = (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "");
  const link = `${baseUrl}/verify-email?token=${token}`;
  const { text, html } = verificationEmailBody(link, user.name);

  await sendMail({
    to: user.email,
    subject: "Verify your MediaShelf email address",
    text,
    html,
  });
}

export type VerifyTokenResult = "ok" | "invalid" | "expired" | "used";

/** Validates and consumes a raw token from a verification link. Single-use — calling it twice with the same token fails the second time. */
export async function consumeVerificationToken(rawToken: string): Promise<VerifyTokenResult> {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.emailVerificationToken.findUnique({ where: { tokenHash } });

  if (!record) return "invalid";
  if (record.usedAt) return "used";
  if (record.expiresAt.getTime() < Date.now()) return "expired";

  await prisma.$transaction([
    prisma.emailVerificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerified: true, emailVerifiedAt: new Date() },
    }),
  ]);

  return "ok";
}

export type ResendResult = "sent" | "already-verified" | "cooldown";

/** Resends the verification email, subject to a short cooldown to prevent abuse. */
export async function resendVerificationEmail(user: {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
}): Promise<ResendResult> {
  if (user.emailVerified) return "already-verified";

  const mostRecent = await prisma.emailVerificationToken.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  if (mostRecent && Date.now() - mostRecent.createdAt.getTime() < RESEND_COOLDOWN_MS) {
    return "cooldown";
  }

  await sendVerificationEmail(user);
  return "sent";
}
