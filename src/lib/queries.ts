import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { monthRange, todayISO, yearRange } from "./dates";
import { meiStatus, proportionalLimitCents } from "./mei";

const notCanceled = { not: "CANCELED" } as const;

/** Receita bruta do ano (base do limite MEI): entradas nao canceladas, pela data do lancamento. */
export async function getYearRevenueCents(userId: string, year: number, tx: Prisma.TransactionClient = prisma) {
  const agg = await tx.transaction.aggregate({
    where: { userId, type: "INCOME", status: notCanceled, date: yearRange(year) },
    _sum: { amountCents: true },
  });
  return agg._sum.amountCents ?? 0;
}

export async function getMeiStatus(user: { id: string; annualLimitCents: number; openingDate: Date }, year: number) {
  const revenue = await getYearRevenueCents(user.id, year);
  const limit = proportionalLimitCents(user.annualLimitCents, user.openingDate, year);
  return meiStatus(revenue, limit);
}

export async function getDashboardData(user: { id: string; annualLimitCents: number; openingDate: Date }) {
  const [y, m] = todayISO().split("-").map(Number);

  const [monthIncome, monthExpense, paidIncome, paidExpense, yearRows, latest, mei, lowStock] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId: user.id, type: "INCOME", status: notCanceled, date: monthRange(y, m) },
      _sum: { amountCents: true },
    }),
    prisma.transaction.aggregate({
      where: { userId: user.id, type: "EXPENSE", status: notCanceled, date: monthRange(y, m) },
      _sum: { amountCents: true },
    }),
    prisma.transaction.aggregate({
      where: { userId: user.id, type: "INCOME", status: "PAID" },
      _sum: { amountCents: true },
    }),
    prisma.transaction.aggregate({
      where: { userId: user.id, type: "EXPENSE", status: "PAID" },
      _sum: { amountCents: true },
    }),
    prisma.transaction.findMany({
      where: { userId: user.id, status: notCanceled, date: yearRange(y) },
      select: { type: true, amountCents: true, date: true },
    }),
    prisma.transaction.findMany({
      where: { userId: user.id },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 30,
      include: { customer: { select: { name: true } } },
    }),
    getMeiStatus(user, y),
    prisma.productService.findMany({
      where: { userId: user.id, type: "PRODUCT", active: true, minStock: { not: null } },
      select: { id: true, name: true, stockQty: true, minStock: true },
    }),
  ]);

  // Serie mensal do ano corrente para o grafico
  const monthly = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, income: 0, expense: 0 }));
  for (const r of yearRows) {
    const bucket = monthly[r.date.getUTCMonth()];
    if (r.type === "INCOME") bucket.income += r.amountCents;
    else bucket.expense += r.amountCents;
  }

  return {
    year: y,
    month: m,
    monthIncomeCents: monthIncome._sum.amountCents ?? 0,
    monthExpenseCents: monthExpense._sum.amountCents ?? 0,
    balanceCents: (paidIncome._sum.amountCents ?? 0) - (paidExpense._sum.amountCents ?? 0),
    monthly,
    mei,
    latest,
    lowStock: lowStock.filter((p) => (p.stockQty ?? 0) <= (p.minStock ?? 0)),
  };
}

/** Dados consolidados para a DASN-SIMEI */
export async function getDasnReport(user: { id: string; hasEmployee: boolean; annualLimitCents: number; openingDate: Date }, year: number) {
  const rows = await prisma.transaction.groupBy({
    by: ["type", "revenueKind"],
    where: { userId: user.id, status: notCanceled, date: yearRange(year) },
    _sum: { amountCents: true },
    _count: true,
  });

  const sum = (pred: (r: (typeof rows)[number]) => boolean) =>
    rows.filter(pred).reduce((acc, r) => acc + (r._sum.amountCents ?? 0), 0);

  const commerce = sum((r) => r.type === "INCOME" && r.revenueKind === "COMMERCE_INDUSTRY");
  const services = sum((r) => r.type === "INCOME" && r.revenueKind === "SERVICES");
  const unclassified = sum((r) => r.type === "INCOME" && r.revenueKind === null);
  const expenses = sum((r) => r.type === "EXPENSE");
  const totalRevenue = commerce + services + unclassified;
  const limit = proportionalLimitCents(user.annualLimitCents, user.openingDate, year);

  return {
    year,
    commerceCents: commerce,
    servicesCents: services,
    unclassifiedCents: unclassified,
    totalRevenueCents: totalRevenue,
    expensesCents: expenses,
    resultCents: totalRevenue - expenses,
    hasEmployee: user.hasEmployee,
    mei: meiStatus(totalRevenue, limit),
  };
}
