import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";

export const dynamic = "force-dynamic";

// POST /api/onboarding — saves the first-run wizard's choices and marks
// it done. Also used by Settings' "Redo setup" to re-save after editing.
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  await prisma.user.update({
    where: { id: auth },
    data: { hasCompletedOnboarding: true, onboardingPreferences: body ?? {} },
  });
  return NextResponse.json({ ok: true });
}
