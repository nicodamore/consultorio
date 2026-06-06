import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { consumeToken } from "@/lib/auth/tokens";

const S = z.object({ token: z.string(), password: z.string().min(8).regex(/\d/) });

export async function POST(req: Request) {
  const p = S.safeParse(await req.json());
  if (!p.success) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const t = await consumeToken(p.data.token, "PASSWORD_SETUP");
  if (!t) return NextResponse.json({ error: "invalid_or_expired" }, { status: 400 });
  await prisma.user.update({
    where: { id: t.userId },
    data: { passwordHash: await bcrypt.hash(p.data.password, 12), emailVerifiedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
