import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { decryptField } from "@/lib/crypto";
import { verifyTotpToken, generateBackupCodes, hashBackupCodes } from "@/lib/totp";

export const dynamic = "force-dynamic";

// POST /api/account/2fa/verify — confirms the code from the authenticator
// app matches the pending secret from /setup, turns 2FA on, and mints a
// fresh set of backup codes (shown to the user exactly once).
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const body = await req.json().catch(() => ({}));
  const code = String(body.code || "").trim();
  if (!code) {
    return NextResponse.json({ error: "Enter the 6-digit code from your authenticator app." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (user.totpEnabled) {
    return NextResponse.json({ error: "Two-factor authentication is already enabled." }, { status: 400 });
  }
  if (!user.totpSecret) {
    return NextResponse.json({ error: "Start setup again before verifying a code." }, { status: 400 });
  }

  const email = decryptField(user.email);
  const secretBase32 = decryptField(user.totpSecret);
  const valid = verifyTotpToken(secretBase32, email, code);
  if (!valid) {
    return NextResponse.json(
      { error: "That code didn't match. Double-check your device's clock and try again." },
      { status: 400 }
    );
  }

  const backupCodes = generateBackupCodes();
  const backupCodesJson = await hashBackupCodes(backupCodes);

  await prisma.user.update({
    where: { id: userId },
    data: { totpEnabled: true, totpBackupCodes: backupCodesJson },
  });

  return NextResponse.json({ ok: true, backupCodes });
}
