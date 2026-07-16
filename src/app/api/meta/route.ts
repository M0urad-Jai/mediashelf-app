import { NextResponse } from "next/server";
import pkg from "../../../../package.json";

export const dynamic = "force-static";

// GET /api/meta — public, unauthenticated. Just app version info for the
// Help & Support settings tab; nothing user-specific.
export async function GET() {
  return NextResponse.json({ name: pkg.name, version: pkg.version });
}
