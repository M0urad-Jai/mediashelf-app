import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";

export const dynamic = "force-dynamic";

// DELETE /api/account — permanently deletes the account and everything
// owned by it (MediaItems, Collections, CollectionItems all cascade via
// the schema's onDelete: Cascade). Requires the current password as
// confirmation, same bar as changing it.
export async function DELETE(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const password = String(body.password || "");

  const user = await prisma.user.findUnique({ where: { id: auth } });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 400 });
  }

  await prisma.user.delete({ where: { id: auth } });
  return NextResponse.json({ ok: true });
}
