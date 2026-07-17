import { NextRequest, NextResponse } from "next/server";
import { consumeVerificationToken } from "@/lib/emailVerification";

export const dynamic = "force-dynamic";

// POST /api/auth/verify-email — { token } from the emailed link. Not
// gated behind requireUserId(): the token itself is the credential, so
// this works whether or not the browser verifying it is signed in (e.g.
// the link was opened on a different device than the one they registered
// on).
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const token = String(body.token || "").trim();
  if (!token) {
    return NextResponse.json({ status: "invalid", error: "Missing verification token." }, { status: 400 });
  }

  const result = await consumeVerificationToken(token);

  if (result === "ok") {
    return NextResponse.json({ status: "ok" });
  }

  const messages: Record<string, string> = {
    invalid: "That verification link isn't valid.",
    expired: "That verification link has expired.",
    used: "That verification link has already been used.",
  };
  return NextResponse.json({ status: result, error: messages[result] }, { status: 400 });
}
