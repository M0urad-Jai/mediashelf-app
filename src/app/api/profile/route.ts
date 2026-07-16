import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { encryptNullable } from "@/lib/crypto";
import { toPublicUser } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const user = await prisma.user.findUnique({
    where: { id: auth },
    select: { id: true, email: true, name: true, createdAt: true },
  });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ user: toPublicUser(user) });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const name = body.name != null ? String(body.name).trim() || null : undefined;

  const user = await prisma.user.update({
    where: { id: auth },
    data: name !== undefined ? { name: encryptNullable(name) } : {},
    select: { id: true, email: true, name: true, createdAt: true },
  });
  return NextResponse.json({ user: toPublicUser(user) });
}
