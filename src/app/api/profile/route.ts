import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { encryptNullable } from "@/lib/crypto";
import { toPublicUser } from "@/lib/serialize";

export const dynamic = "force-dynamic";

// Generous but bounded — this is a compressed (client-resized) data URL,
// not an original photo. ~1.5MB of base64 is comfortably more than a
// resized square avatar needs, and keeps someone from pasting an
// enormous string into the DB via a crafted request.
const MAX_AVATAR_LENGTH = 1_500_000;

export async function GET() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const user = await prisma.user.findUnique({
    where: { id: auth },
    select: { id: true, email: true, name: true, avatarUrl: true, createdAt: true },
  });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ user: toPublicUser(user) });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const name = body.name != null ? String(body.name).trim() || null : undefined;

  let avatarUrl: string | null | undefined = undefined;
  if ("avatarUrl" in body) {
    if (body.avatarUrl === null) {
      avatarUrl = null;
    } else {
      const value = String(body.avatarUrl);
      if (!/^data:image\/(png|jpeg|jpg|webp);base64,/.test(value)) {
        return NextResponse.json({ error: "Avatar must be a PNG, JPEG, or WebP image." }, { status: 400 });
      }
      if (value.length > MAX_AVATAR_LENGTH) {
        return NextResponse.json({ error: "That image is too large — try a smaller photo." }, { status: 400 });
      }
      avatarUrl = value;
    }
  }

  const user = await prisma.user.update({
    where: { id: auth },
    data: {
      ...(name !== undefined ? { name: encryptNullable(name) } : {}),
      ...(avatarUrl !== undefined ? { avatarUrl: encryptNullable(avatarUrl) } : {}),
    },
    select: { id: true, email: true, name: true, avatarUrl: true, createdAt: true },
  });
  return NextResponse.json({ user: toPublicUser(user) });
}
