import Link from "next/link";
import TransactionsTable from "@/components/TransactionsTable";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayISO, yearRange } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { toTxRow } from "@/lib/serialize";

export const metadata = { title: "Fluxo de caixa" };

export default async function TransacoesPage({ searchParams }: { searchParams: { ano?: string } }) {
  const user = await requireUser();
  const current = Number(todayISO().slice(0, 4));
  const year = Number(searchParams.ano) || current;

  const rows = await prisma.transaction.findMany({
    where: { userId: user.id, date: yearRange(year) },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: { customer: { select: { name: true } } },
  });

  const active = rows.filter((r) => r.status !== "CANCELED");
  const income = active.filter((r) => r.type === "INCOME").reduce((a, r) => a + r.amountCents, 0);
  const expense = active.filter((r) => r.type === "EXPENSE").reduce((a, r) => a + r.amountCents, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Fluxo de caixa</h1>
          <p className="text-sm text-slate-500">
            {year}: <span className="text-emerald-600">{formatBRL(income)}</span> em entradas ·{" "}
            <span className="text-rose-600">{formatBRL(expense)}</span> em saidas
          </p>
        </div>
        <div className="flex gap-1">
          {[current - 1, current].map((y) => (
            <Link key={y} href={`/transacoes?ano=${y}`}
              className={`chip ${y === year ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200"}`}>
              {y}
            </Link>
          ))}
        </div>
      </div>
      <section className="card">
        <TransactionsTable rows={rows.map(toTxRow)} />
      </section>
    </div>
  );
}
