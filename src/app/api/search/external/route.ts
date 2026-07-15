import { NextRequest, NextResponse } from "next/server";
import { requireUserId } from "@/lib/requireUser";
import { searchExternal } from "@/lib/providers";
import { MediaType } from "@prisma/client";
import { MEDIA_TYPES } from "@/lib/mediaConfig";

export const dynamic = "force-dynamic";

// GET /api/search/external?type=BOOK&q=ishiguro
export async function GET(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") as MediaType | null;
  const q = searchParams.get("q") || "";

  if (!type || !MEDIA_TYPES.includes(type)) {
    return NextResponse.json({ error: "Invalid or missing type" }, { status: 400 });
  }
  if (!q.trim()) {
    return NextResponse.json({ results: [] });
  }

  try {
    const results = await searchExternal(type, q);
    return NextResponse.json({ results });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ results: [], error: "Search failed" }, { status: 502 });
  }
}
