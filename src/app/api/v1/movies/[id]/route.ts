import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { traktIds } from "@/lib/trakt";
import { toPublicItem } from "@/lib/serialize";

export const dynamic = "force-dynamic";

// GET /api/v1/movies/:id?id_type=tmdb — id_type defaults to the internal id.
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const idType = new URL(req.url).searchParams.get("id_type");
  const item = await prisma.mediaItem.findFirst({
    where: {
      userId: auth.userId,
      type: "MOVIE",
      ...(idType
        ? { OR: [{ externalSource: idType.toUpperCase(), externalId: params.id }, { externalIds: { path: [idType], equals: params.id } }] }
        : { id: params.id }),
    },
  });
  if (!item) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const pub = toPublicItem(item);
  return NextResponse.json({
    title: pub.title,
    year: pub.year,
    ids: traktIds(pub),
    overview: pub.overview,
    runtime: pub.runtimeMinutes,
    genres: pub.genres?.split(",").map((g) => g.trim()) ?? [],
    rating: pub.rating,
    status: pub.status,
  });
}
