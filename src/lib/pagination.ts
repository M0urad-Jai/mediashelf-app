import { NextRequest, NextResponse } from "next/server";

export function parsePagination(req: NextRequest, defaultLimit = 20, maxLimit = 100) {
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(
    maxLimit,
    Math.max(1, parseInt(searchParams.get("limit") ?? String(defaultLimit), 10) || defaultLimit)
  );
  return { page, limit, skip: (page - 1) * limit, take: limit };
}

export function paginated<T>(items: T[], total: number, page: number, limit: number): NextResponse {
  return NextResponse.json(items, {
    headers: {
      "X-Pagination-Page": String(page),
      "X-Pagination-Limit": String(limit),
      "X-Pagination-Page-Count": String(Math.max(1, Math.ceil(total / limit))),
      "X-Pagination-Item-Count": String(total),
    },
  });
}
