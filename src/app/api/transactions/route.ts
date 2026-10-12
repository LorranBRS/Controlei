import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route, requireApiUser, HttpError } from "@/lib/api";
import { transactionSchema } from "@/lib/validators";
import { isoToDate, yearRange } from "@/lib/dates";
import { meiStatus, proportionalLimitCents } from "@/lib/mei";
import { getYearRevenueCents } from "@/lib/queries";

/** GET /api/transactions?type=INCOME&status=PENDING&year=2026&q=texto */
export const GET = route(async (req) => {
  const user = await requireApiUser();
  const sp = new URL(req.url).searchParams;
  const type = sp.get("type");
  const status = sp.get("status");
  const year = Number(sp.get("year")) || undefined;
  const q = sp.get("q")?.trim();

  const items = await prisma.transaction.findMany({
    where: {
      userId: user.id,
      ...(type === "INCOME" || type === "EXPENSE" ? { type } : {}),
      ...(status === "PAID" || status === "PENDING" || status === "CANCELED" ? { status } : {}),
      ...(year ? { date: yearRange(year) } : {}),
      ...(q ? { description: { contains: q, mode: "insensitive" as const } } : {}),
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 200,
    include: { customer: { select: { name: true } } },
  });
  return NextResponse.json({ items });
});

/**
 * POST /api/transactions
 * Cria um lancamento. Para receitas, verifica o limite do MEI:
 *  - Resposta 201 sempre traz "mei" (situacao apos o lancamento) para a UI exibir alerta.
 *  - Se o lancamento levar o faturamento a mais de 20% acima do limite, responde 409
 *    (code: MEI_LIMIT_EXCEEDED) e exige reenvio com confirmExceed=true.
 */
export const POST = route(async (req) => {
  const user = await requireApiUser();
  const data = transactionSchema.parse(await req.json());
  const date = isoToDate(data.date);
  const year = date.getUTCFullYear();

  // Garante que cliente/produto pertencem ao usuario (evita IDOR)
  const [customer, product] = await Promise.all([
    data.customerId ? prisma.customer.findFirst({ where: { id: data.customerId, userId: user.id } }) : null,
    data.productServiceId
      ? prisma.productService.findFirst({ where: { id: data.productServiceId, userId: user.id } })
      : null,
  ]);
  if (data.customerId && !customer) throw new HttpError(404, "Cliente/fornecedor nao encontrado");
  if (data.productServiceId && !product) throw new HttpError(404, "Produto/servico nao encontrado");

  // Receita precisa da classificacao da DASN; infere pelo item quando possivel
  let revenueKind = data.revenueKind;
  if (data.type === "INCOME" && !revenueKind) {
    if (!product) throw new HttpError(422, "Informe se a receita e de comercio/industria ou servicos", { field: "revenueKind" });
    revenueKind = product.type === "SERVICE" ? "SERVICES" : "COMMERCE_INDUSTRY";
  }

  if (data.type === "INCOME" && product?.type === "PRODUCT" && data.quantity && data.status !== "CANCELED") {
    if ((product.stockQty ?? 0) < data.quantity && !data.confirmExceed) {
      throw new HttpError(409, `Estoque insuficiente de "${product.name}" (disponivel: ${product.stockQty ?? 0}).`, {
        code: "LOW_STOCK",
      });
    }
  }

  const limitCents = proportionalLimitCents(user.annualLimitCents, user.openingDate, year);

  const result = await prisma.$transaction(async (tx) => {
    const countsForLimit = data.type === "INCOME" && data.status !== "CANCELED";
    const currentRevenue = await getYearRevenueCents(user.id, year, tx);
    const after = meiStatus(currentRevenue + (countsForLimit ? data.amount : 0), limitCents);

    if (countsForLimit && after.level === "desenquadrado" && !data.confirmExceed) {
      throw new HttpError(409, after.message, { code: "MEI_LIMIT_EXCEEDED", mei: after });
    }

    const transaction = await tx.transaction.create({
      data: {
        userId: user.id,
        type: data.type,
        status: data.status,
        description: data.description,
        category: data.category,
        amountCents: data.amount,
        date,
        revenueKind: data.type === "INCOME" ? revenueKind : null,
        paymentMethod: data.paymentMethod,
        customerId: customer?.id,
        productServiceId: product?.id,
        quantity: data.quantity,
      },
    });

    // Estoque basico: venda baixa, compra repoe
    if (product?.type === "PRODUCT" && data.quantity && data.status !== "CANCELED") {
      await tx.productService.update({
        where: { id: product.id },
        data: { stockQty: { increment: data.type === "INCOME" ? -data.quantity : data.quantity } },
      });
    }

    return { transaction, mei: after };
  });

  return NextResponse.json(result, { status: 201 });
});
