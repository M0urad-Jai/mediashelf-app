import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { validatePassword } from "@/lib/auth";
import { blindIndex, encryptField, encryptNullable } from "@/lib/crypto";
import { sendVerificationEmail } from "@/lib/emailVerification";
import { checkRateLimit, RATE_LIMITS, requestIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").toLowerCase().trim();
  const ipLimit = await checkRateLimit(`register:${requestIp(req)}:${email ? blindIndex(email) : "missing"}`, RATE_LIMITS.registration.limit, RATE_LIMITS.registration.windowSeconds);
  if (!ipLimit.allowed) return NextResponse.json({ error: "Too many registration attempts. Try again later." }, { status: 429 });
  const password = String(body.password || "");
  const name = body.name ? String(body.name).trim() : null;

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }
  const passwordError = validatePassword(password);
  if (passwordError) {
    return NextResponse.json({ error: passwordError }, { status: 400 });
  }

  const emailHash = blindIndex(email);
  const existing = await prisma.user.findUnique({ where: { emailHash } });
  if (existing) {
    return NextResponse.json(
      { error: "An account with that email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: {
      email: encryptField(email),
      emailHash,
      name: encryptNullable(name),
      passwordHash,
    },
  });

  // Registration succeeds regardless of whether the email send works —
  // the mail server being briefly unreachable shouldn't block account
  // creation. The user can always hit "resend" from within the app.
  try {
    await sendVerificationEmail({ id: user.id, email, name });
  } catch (err) {
    console.error("Failed to send verification email:", err);
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
