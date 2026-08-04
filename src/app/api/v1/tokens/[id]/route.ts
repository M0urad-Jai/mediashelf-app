import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";

export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const token = await prisma.apiToken.findFirst({ where: { id: params.id, userId: auth } });
  if (!token) return NextResponse.json({ error: "not_found" }, { status: 404 });

  await prisma.apiToken.update({ where: { id: token.id }, data: { revokedAt: new Date() } });
  return new NextResponse(null, { status: 204 });
}
