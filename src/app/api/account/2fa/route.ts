import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { countRemainingBackupCodes } from "@/lib/totp";

export const dynamic = "force-dynamic";

// GET /api/account/2fa — current 2FA status for the settings page.
export async function GET() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const user = await prisma.user.findUnique({
    where: { id: auth },
    select: { totpEnabled: true, totpBackupCodes: true },
  });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    enabled: user.totpEnabled,
    remainingBackupCodes: user.totpEnabled ? countRemainingBackupCodes(user.totpBackupCodes) : 0,
  });
}
