import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { decryptField, encryptField } from "@/lib/crypto";
import { generateTotpSecret, buildOtpauthUri } from "@/lib/totp";

export const dynamic = "force-dynamic";

// POST /api/account/2fa/setup — starts (or restarts) enrollment. Generates
// a new secret, stores it encrypted but NOT yet enabled, and returns a QR
// code + the raw secret for manual entry. Nothing takes effect until the
// user proves they can generate a code from it via /verify.
export async function POST() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (user.totpEnabled) {
    return NextResponse.json(
      { error: "Two-factor authentication is already enabled. Disable it first to set it up again." },
      { status: 400 }
    );
  }

  const secretBase32 = generateTotpSecret();

  await prisma.user.update({
    where: { id: userId },
    data: { totpSecret: encryptField(secretBase32), totpBackupCodes: null },
  });

  const email = decryptField(user.email);
  const otpauthUri = buildOtpauthUri(secretBase32, email);
  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, { margin: 1, width: 220 });

  return NextResponse.json({ secret: secretBase32, otpauthUri, qrCodeDataUrl });
}
