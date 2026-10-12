import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route, requireApiUser, HttpError } from "@/lib/api";

type Ctx = { params: { id: string } };

/** Desativa em vez de apagar, para preservar o historico dos lancamentos */
export const DELETE = route<Ctx>(async (_req, { params }) => {
  const user = await requireApiUser();
  const { count } = await prisma.productService.updateMany({
    where: { id: params.id, userId: user.id },
    data: { active: false },
  });
  if (!count) throw new HttpError(404, "Item nao encontrado");
  return NextResponse.json({ ok: true });
});
