import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { toPublicUser } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const user = await prisma.user.findUnique({ where: { id: auth.userId } });
  if (!user) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const pub = toPublicUser(user);
  return NextResponse.json({ user: { username: pub.id, name: pub.name, avatar: pub.avatarUrl, joined_at: pub.createdAt } });
}
