import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route, requireApiUser } from "@/lib/api";
import { getDasnReport } from "@/lib/queries";
import { dateToISO, yearRange, todayISO } from "@/lib/dates";
import { formatCNPJ } from "@/lib/cnpj";

const csvCell = (v: string | number | null | undefined) => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // evita injecao de formula no Excel
  return `"${s.replace(/"/g, '""')}"`;
};
const reais = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/** GET /api/reports/dasn?year=2026&format=json|csv */
export const GET = route(async (req) => {
  const user = await requireApiUser();
  const sp = new URL(req.url).searchParams;
  const year = Number(sp.get("year")) || Number(todayISO().slice(0, 4)) - 1;
  const report = await getDasnReport(user, year);

  if (sp.get("format") !== "csv") return NextResponse.json(report);

  const rows = await prisma.transaction.findMany({
    where: { userId: user.id, status: { not: "CANCELED" }, date: yearRange(year) },
    orderBy: { date: "asc" },
    include: { customer: { select: { name: true } } },
  });

  const lines = [
    ["Relatorio DASN-SIMEI", year],
    ["CNPJ", formatCNPJ(user.cnpj)],
    ["Razao social", user.razaoSocial],
    ["Receita bruta - comercio/industria", reais(report.commerceCents)],
    ["Receita bruta - servicos", reais(report.servicesCents)],
    ["Receita sem classificacao", reais(report.unclassifiedCents)],
    ["Receita bruta total", reais(report.totalRevenueCents)],
    ["Teve empregado", report.hasEmployee ? "Sim" : "Nao"],
    [],
    ["Data", "Tipo", "Classificacao", "Descricao", "Categoria", "Cliente/Fornecedor", "Status", "Valor (R$)"],
    ...rows.map((r) => [
      dateToISO(r.date),
      r.type === "INCOME" ? "Receita" : "Despesa",
      r.revenueKind === "SERVICES" ? "Servicos" : r.revenueKind === "COMMERCE_INDUSTRY" ? "Comercio/Industria" : "",
      r.description,
      r.category,
      r.customer?.name ?? "",
      r.status === "PAID" ? "Pago" : "Pendente",
      reais(r.amountCents),
    ]),
  ];

  // BOM + ";" para abrir certo no Excel em portugues
  const csv = "﻿" + lines.map((l) => l.map(csvCell).join(";")).join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="dasn-simei-${year}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
