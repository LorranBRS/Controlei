import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { endSession, getCurrentUser } from "@/lib/auth";
import { route } from "@/lib/api";

/** POST /api/auth/logout          -> encerra a sessao atual
 *  POST /api/auth/logout?all=1    -> invalida todas as sessoes (todos os dispositivos) */
export const POST = route(async (req) => {
  if (new URL(req.url).searchParams.get("all") === "1") {
    const user = await getCurrentUser();
    if (user) await prisma.user.update({ where: { id: user.id }, data: { tokenVersion: { increment: 1 } } });
  }
  endSession();
  return NextResponse.json({ ok: true });
});
