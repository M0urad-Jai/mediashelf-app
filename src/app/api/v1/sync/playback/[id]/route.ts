import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const item = await prisma.mediaItem.findFirst({ where: { id: params.id, userId: auth.userId } });
  if (!item) return NextResponse.json({ error: "not_found" }, { status: 404 });

  await prisma.mediaItem.update({ where: { id: item.id }, data: { progress: null } });
  return new NextResponse(null, { status: 204 });
}
