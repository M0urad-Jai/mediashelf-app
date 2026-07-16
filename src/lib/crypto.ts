import crypto from "crypto";

/**
 * Field-level encryption for personal data at rest (email, display name,
 * personal notes). Uses AES-256-GCM (authenticated — tampering with
 * ciphertext is detected, not just decryption garbage) with a random IV
 * per value, so encrypting the same string twice produces different
 * ciphertext.
 *
 * What this protects against: someone getting a copy of the database
 * (a DB dump, a misconfigured backup, a compromised read-only DB
 * credential) without also getting the app server's environment.
 *
 * What this does NOT protect against: someone who compromises the
 * running application itself — they'd have the decryption key in memory
 * (from ENCRYPTION_KEY) and could just call decryptField() like the app
 * does. No amount of at-rest encryption can fix that; it would need
 * something like per-user client-side keys, which is a much bigger
 * architecture change. Passwords are NOT encrypted here — they're
 * bcrypt-*hashed*, which is one-way and stronger than encryption for
 * that specific case, since even the app itself can't recover them.
 */

const ALGO = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function getKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) {
    throw new Error(
      "ENCRYPTION_KEY is not set. Generate one with `openssl rand -base64 32` and put it in .env."
    );
  }
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new Error("ENCRYPTION_KEY must decode to exactly 32 bytes (256 bits).");
  }
  return key;
}

function getBlindIndexKey(): Buffer {
  const raw = process.env.BLIND_INDEX_KEY;
  if (!raw) {
    throw new Error(
      "BLIND_INDEX_KEY is not set. Generate one with `openssl rand -base64 32` and put it in .env."
    );
  }
  return Buffer.from(raw, "base64");
}

/** Encrypts a string. Output is base64(iv || authTag || ciphertext). */
export function encryptField(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, ciphertext]).toString("base64");
}

/** Decrypts a value produced by encryptField(). Throws if tampered or wrong key. */
export function decryptField(packed: string): string {
  const key = getKey();
  const buf = Buffer.from(packed, "base64");
  const iv = buf.subarray(0, IV_LENGTH);
  const authTag = buf.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = buf.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString("utf8");
}

export function encryptNullable(value: string | null | undefined): string | null {
  if (value == null || value === "") return null;
  return encryptField(value);
}

export function decryptNullable(value: string | null | undefined): string | null {
  if (value == null) return null;
  try {
    return decryptField(value);
  } catch {
    // Ciphertext from a different key, or corrupted — fail closed, not open.
    return null;
  }
}

/**
 * Deterministic HMAC-SHA256 "blind index" — lets us look up an encrypted
 * row (e.g. find a user by email) without decrypting every row in the
 * table, and without storing the email in a directly reversible form.
 * Uses a separate key from AES so a leak of one doesn't compromise both.
 */
export function blindIndex(value: string): string {
  const key = getBlindIndexKey();
  return crypto.createHmac("sha256", key).update(value.trim().toLowerCase()).digest("hex");
}
