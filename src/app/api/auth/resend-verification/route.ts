import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { decryptField, decryptNullable } from "@/lib/crypto";
import { resendVerificationEmail } from "@/lib/emailVerification";

export const dynamic = "force-dynamic";

// POST /api/auth/resend-verification — re-sends the verification email
// to the signed-in user. Rate-limited (see RESEND_COOLDOWN_MS in
// src/lib/emailVerification.ts) so the resend button can't be used to
// spam an inbox.
export async function POST() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const user = await prisma.user.findUnique({ where: { id: auth } });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const result = await resendVerificationEmail({
    id: user.id,
    email: decryptField(user.email),
    name: decryptNullable(user.name),
    emailVerified: user.emailVerified,
  });

  if (result === "already-verified") {
    return NextResponse.json({ error: "This email address is already verified." }, { status: 400 });
  }
  if (result === "cooldown") {
    return NextResponse.json({ error: "Give it a moment before requesting another email." }, { status: 429 });
  }

  return NextResponse.json({ ok: true });
}
