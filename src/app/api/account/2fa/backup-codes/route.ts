import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { generateBackupCodes, hashBackupCodes } from "@/lib/totp";

export const dynamic = "force-dynamic";

// POST /api/account/2fa/backup-codes — invalidates any existing backup
// codes and issues a fresh set. Requires the current password, since the
// old codes stop working the moment this succeeds.
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const body = await req.json().catch(() => ({}));
  const password = String(body.password || "");

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!user.totpEnabled) {
    return NextResponse.json({ error: "Two-factor authentication isn't enabled." }, { status: 400 });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 400 });
  }

  const backupCodes = generateBackupCodes();
  const backupCodesJson = await hashBackupCodes(backupCodes);

  await prisma.user.update({ where: { id: userId }, data: { totpBackupCodes: backupCodesJson } });

  return NextResponse.json({ ok: true, backupCodes });
}
