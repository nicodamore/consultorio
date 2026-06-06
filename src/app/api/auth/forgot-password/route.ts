import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { issueToken } from "@/lib/auth/tokens";
import { sendMail, resetEmail } from "@/lib/auth/email";

export async function POST(req: Request) {
  const { email } = z.object({ email: z.string().email() }).parse(await req.json());
  const u = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (u?.isActive && u.passwordHash) {
    await sendMail({ to: u.email, ...resetEmail(await issueToken(u.id, "PASSWORD_RESET", 1)) });
  }
  return NextResponse.json({ ok: true }); // respuesta siempre igual (no revela si existe)
}
