import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/requireUser";
import { getPersonDetails } from "@/lib/providers/tmdb";

export const dynamic = "force-dynamic";

// GET /api/person/[id] — a TMDB person's bio + combined credit list, for
// the "Cast & Crew" links on the item detail page to land somewhere real.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const person = await getPersonDetails(params.id);
  if (!person) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ person });
}
