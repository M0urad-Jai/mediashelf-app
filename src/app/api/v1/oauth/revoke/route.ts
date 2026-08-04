import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/apiToken";

export const dynamic = "force-dynamic";

// POST /api/v1/oauth/revoke { token } — RFC 7009. Always 200, per spec,
// whether or not the token was found.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const token = typeof body.token === "string" ? body.token : "";
  if (token) {
    const hash = hashToken(token);
    await prisma.oAuthToken.updateMany({
      where: { OR: [{ accessTokenHash: hash }, { refreshTokenHash: hash }] },
      data: { revokedAt: new Date() },
    });
  }
  return NextResponse.json({}, { status: 200 });
}
