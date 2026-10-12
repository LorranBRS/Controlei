import Link from "next/link";
import Alert from "@/components/Alert";
import MeiThermometer from "@/components/MeiThermometer";
import MetricCard from "@/components/MetricCard";
import RevenueChart from "@/components/RevenueChart";
import TransactionsTable from "@/components/TransactionsTable";
import { requireUser } from "@/lib/auth";
import { MONTHS_SHORT } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { getDashboardData } from "@/lib/queries";
import { toTxRow } from "@/lib/serialize";

export const metadata = { title: "Painel" };

export default async function DashboardPage() {
  const user = await requireUser();
  const d = await getDashboardData(user);
  const monthName = MONTHS_SHORT[d.month - 1];
  const monthResult = d.monthIncomeCents - d.monthExpenseCents;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Ola, {user.name.split(" ")[0]}</h1>
        <p className="text-sm text-slate-500">Resumo de {monthName}/{d.year}</p>
      </div>

      {d.mei.level !== "ok" && (
        <Alert tone={d.mei.level === "atencao" ? "warning" : "danger"}>
          <strong>Limite do MEI:</strong> {d.mei.message}
        </Alert>
      )}
      {d.lowStock.length > 0 && (
        <Alert tone="warning">
          <strong>Estoque baixo:</strong> {d.lowStock.map((p) => `${p.name} (${p.stockQty})`).join(", ")}.{" "}
          <Link href="/produtos" className="underline">Ver estoque</Link>
        </Alert>
      )}

      {/* Cards de metricas */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label={`Faturamento ${monthName}`} value={formatBRL(d.monthIncomeCents)} tone="positive" hint="Entradas do mes (exceto canceladas)" />
        <MetricCard label={`Despesas ${monthName}`} value={formatBRL(d.monthExpenseCents)} tone="negative"
          hint={`Resultado do mes: ${formatBRL(monthResult)}`} />
        <MetricCard label="Saldo atual" value={formatBRL(d.balanceCents)} tone={d.balanceCents >= 0 ? "neutral" : "negative"}
          hint="Recebido − pago (todo o periodo)" />
        <MeiThermometer mei={d.mei} year={d.year} />
      </section>

      <section className="card">
        <h2 className="mb-2 font-semibold">Entradas x Saidas em {d.year}</h2>
        <RevenueChart data={d.monthly} />
      </section>

      <section className="card">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Ultimas transacoes</h2>
          <Link href="/transacoes" className="text-sm text-brand-600 hover:underline">Ver todas</Link>
        </div>
        <TransactionsTable rows={d.latest.map(toTxRow)} compact />
      </section>
    </div>
  );
}
