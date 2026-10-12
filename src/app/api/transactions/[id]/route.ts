import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route, requireApiUser, HttpError } from "@/lib/api";
import { transactionPatchSchema } from "@/lib/validators";

type Ctx = { params: { id: string } };

async function findOwned(id: string, userId: string) {
  const t = await prisma.transaction.findFirst({ where: { id, userId } });
  if (!t) throw new HttpError(404, "Lancamento nao encontrado");
  return t;
}

/** PATCH: muda o status (ex.: marcar como pago/recebido) */
export const PATCH = route<Ctx>(async (req, { params }) => {
  const user = await requireApiUser();
  const { status } = transactionPatchSchema.parse(await req.json());
  const t = await findOwned(params.id, user.id);

  await prisma.$transaction(async (tx) => {
    await tx.transaction.update({ where: { id: t.id }, data: { status } });
    // Cancelar devolve o estoque; "descancelar" baixa de novo
    if (t.productServiceId && t.quantity && (status === "CANCELED") !== (t.status === "CANCELED")) {
      const sign = (t.type === "INCOME" ? 1 : -1) * (status === "CANCELED" ? 1 : -1);
      await tx.productService.updateMany({
        where: { id: t.productServiceId, type: "PRODUCT" },
        data: { stockQty: { increment: sign * t.quantity } },
      });
    }
  });
  return NextResponse.json({ ok: true });
});

/** DELETE: remove o lancamento (devolve estoque se aplicavel) */
export const DELETE = route<Ctx>(async (_req, { params }) => {
  const user = await requireApiUser();
  const t = await findOwned(params.id, user.id);
  await prisma.$transaction(async (tx) => {
    if (t.productServiceId && t.quantity && t.status !== "CANCELED") {
      await tx.productService.updateMany({
        where: { id: t.productServiceId, type: "PRODUCT" },
        data: { stockQty: { increment: t.type === "INCOME" ? t.quantity : -t.quantity } },
      });
    }
    await tx.transaction.delete({ where: { id: t.id } });
  });
  return NextResponse.json({ ok: true });
});
