import crypto from "crypto";

/** Deterministic hash used as the DB lookup key — raw tokens are never stored. */
export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function generateToken(prefix: string): { raw: string; hash: string } {
  const raw = `${prefix}_${crypto.randomBytes(24).toString("hex")}`;
  return { raw, hash: hashToken(raw) };
}
