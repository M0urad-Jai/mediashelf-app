import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { parsePagination, paginated } from "@/lib/pagination";
import { RESOURCE_TO_TYPE, TYPE_TO_RESOURCE, traktIds } from "@/lib/trakt";
import { MediaType } from "@prisma/client";

export const dynamic = "force-dynamic";

// GET /api/v1/search?query=...&type=movies,shows  — like Trakt's /search/text.
// GET /api/v1/search?id_type=tmdb&id=603          — like Trakt's /search/id.
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(req.url);
  const { skip, take, page, limit } = parsePagination(req);
  const query = searchParams.get("query")?.trim();
  const idType = searchParams.get("id_type");
  const id = searchParams.get("id");
  const typeFilter = searchParams
    .get("type")
    ?.split(",")
    .map((r) => RESOURCE_TO_TYPE[r.trim()])
    .filter(Boolean) as MediaType[] | undefined;

  if (idType && id) {
    const item = await prisma.mediaItem.findFirst({
      where: {
        userId: auth.userId,
        OR: [
          { externalSource: idType.toUpperCase(), externalId: id },
          { externalIds: { path: [idType], equals: id } },
        ],
      },
    });
    return NextResponse.json(item ? [{ type: TYPE_TO_RESOURCE[item.type].replace(/s$/, ""), score: 1, ids: traktIds(item) }] : []);
  }

  if (!query) return NextResponse.json({ error: "query or id_type+id required" }, { status: 400 });

  const where = {
    userId: auth.userId,
    title: { contains: query, mode: "insensitive" as const },
    ...(typeFilter?.length ? { type: { in: typeFilter } } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.mediaItem.findMany({ where, skip, take, orderBy: { title: "asc" } }),
    prisma.mediaItem.count({ where }),
  ]);

  return paginated(
    items.map((i) => ({ type: TYPE_TO_RESOURCE[i.type].replace(/s$/, ""), score: 1, [TYPE_TO_RESOURCE[i.type].replace(/s$/, "")]: { title: i.title, year: i.year, ids: traktIds(i) } })),
    total,
    page,
    limit
  );
}
