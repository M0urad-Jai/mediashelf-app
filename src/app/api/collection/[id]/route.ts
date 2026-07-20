import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/requireUser";
import { getCollectionDetails } from "@/lib/providers/tmdb";

export const dynamic = "force-dynamic";

// GET /api/collection/[id] — a TMDB collection's full member list, for
// the "Part of a collection" link on the item detail page to open
// somewhere that actually shows every title in the series.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const collection = await getCollectionDetails(params.id);
  if (!collection) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ collection });
}
