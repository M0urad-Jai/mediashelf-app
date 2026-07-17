import * as OTPAuth from "otpauth";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

/**
 * TOTP (RFC 6238) two-factor authentication, plus one-time backup codes
 * for when the user doesn't have their authenticator app.
 *
 * The secret itself lives encrypted on the User row (src/lib/crypto.ts) —
 * this module only deals with the raw base32 secret once it's already
 * been decrypted by the caller.
 */

const ISSUER = "MediaShelf";
const BACKUP_CODE_COUNT = 10;

/** A fresh random base32 secret, suitable for storing (encrypted) and for building a TOTP instance. */
export function generateTotpSecret(): string {
  return new OTPAuth.Secret({ size: 20 }).base32;
}

function buildTotp(secretBase32: string, email: string): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: ISSUER,
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
}

/** The otpauth:// URI to render as a QR code in an authenticator app. */
export function buildOtpauthUri(secretBase32: string, email: string): string {
  return buildTotp(secretBase32, email).toString();
}

/** Verifies a 6-digit code, allowing ±1 time step (30s) for clock drift. */
export function verifyTotpToken(secretBase32: string, email: string, token: string): boolean {
  const cleaned = token.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleaned)) return false;
  const delta = buildTotp(secretBase32, email).validate({ token: cleaned, window: 1 });
  return delta !== null;
}

/** Ten single-use recovery codes, formatted like AB12C-3DE45 for readability. */
export function generateBackupCodes(): string[] {
  const codes: string[] = [];
  for (let i = 0; i < BACKUP_CODE_COUNT; i++) {
    const raw = crypto.randomBytes(5).toString("hex").toUpperCase(); // 10 hex chars
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5, 10)}`);
  }
  return codes;
}

type BackupCodeEntry = { hash: string; used: boolean };

/** Bcrypt-hashes each code for storage; codes themselves are shown to the user exactly once. */
export async function hashBackupCodes(codes: string[]): Promise<string> {
  const entries: BackupCodeEntry[] = await Promise.all(
    codes.map(async (code) => ({ hash: await bcrypt.hash(code, 10), used: false }))
  );
  return JSON.stringify(entries);
}

function normalizeBackupCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

/**
 * Checks a candidate backup code against the stored (hashed) set for a
 * user and, if it matches an unused one, marks it used. Each code only
 * works once.
 */
export async function consumeBackupCode(
  userId: string,
  backupCodesJson: string | null,
  candidate: string
): Promise<boolean> {
  if (!backupCodesJson) return false;

  let entries: BackupCodeEntry[];
  try {
    entries = JSON.parse(backupCodesJson);
  } catch {
    return false;
  }

  const normalized = normalizeBackupCode(candidate);
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].used) continue;
    const match = await bcrypt.compare(normalized, entries[i].hash);
    if (match) {
      entries[i] = { ...entries[i], used: true };
      await prisma.user.update({
        where: { id: userId },
        data: { totpBackupCodes: JSON.stringify(entries) },
      });
      return true;
    }
  }
  return false;
}

/** How many unused backup codes remain, for display in Settings. */
export function countRemainingBackupCodes(backupCodesJson: string | null): number {
  if (!backupCodesJson) return 0;
  try {
    const entries: BackupCodeEntry[] = JSON.parse(backupCodesJson);
    return entries.filter((e) => !e.used).length;
  } catch {
    return 0;
  }
}
