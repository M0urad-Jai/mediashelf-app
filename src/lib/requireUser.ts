import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/auth";

/**
 * Call at the top of any API route that needs a signed-in user.
 * Returns the user id, or a ready-to-return 401 NextResponse.
 * Usage:
 *   const auth = await requireUserId();
 *   if (auth instanceof NextResponse) return auth;
 *   const userId = auth;
 */
export async function requireUserId(): Promise<string | NextResponse> {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  return userId;
}
