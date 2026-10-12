import Link from "next/link";
import Alert from "@/components/Alert";
import PrintButton from "@/components/PrintButton";
import { requireUser } from "@/lib/auth";
import { formatCNPJ } from "@/lib/cnpj";
import { todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { getDasnReport } from "@/lib/queries";

export const metadata = { title: "Relatorio DASN-SIMEI" };

export default async function RelatoriosPage({ searchParams }: { searchParams: { ano?: string } }) {
  const user = await requireUser();
  const current = Number(todayISO().slice(0, 4));
  // A DASN de um ano e entregue ate 31/05 do ano seguinte -> padrao: ano anterior
  const year = Number(searchParams.ano) || current - 1;
  const r = await getDasnReport(user, year);
  const years = [current - 2, current - 1, current].filter((y) => y >= user.openingDate.getUTCFullYear());

  const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
    <div className={`flex justify-between border-b border-slate-100 py-2 ${strong ? "font-bold" : ""}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Relatorio para a DASN-SIMEI</h1>
          <p className="text-sm text-slate-500">Use estes valores ao preencher a declaracao anual no Portal do Empreendedor.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {years.map((y) => (
            <Link key={y} href={`/relatorios?ano=${y}`}
              className={`chip ${y === year ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200"}`}>
              {y}
            </Link>
          ))}
        </div>
      </div>

      {r.unclassifiedCents > 0 && (
        <Alert tone="warning">
          Existem {formatBRL(r.unclassifiedCents)} em receitas sem classificacao (comercio ou servicos). Revise antes de declarar.
        </Alert>
      )}
      {r.mei.level === "excedido" || r.mei.level === "desenquadrado" ? <Alert tone="danger">{r.mei.message}</Alert> : null}

      <section className="card max-w-2xl">
        <p className="text-xs uppercase text-slate-500">Ano-calendario {year}</p>
        <p className="font-semibold">{user.razaoSocial}</p>
        <p className="mb-4 text-sm text-slate-500">CNPJ {formatCNPJ(user.cnpj)}</p>

        <Row label="Receita bruta - comercio, industria e transporte" value={formatBRL(r.commerceCents)} />
        <Row label="Receita bruta - prestacao de servicos" value={formatBRL(r.servicesCents)} />
        {r.unclassifiedCents > 0 && <Row label="Receita sem classificacao" value={formatBRL(r.unclassifiedCents)} />}
        <Row label="Receita bruta total" value={formatBRL(r.totalRevenueCents)} strong />
        <Row label="Possuiu empregado no ano?" value={r.hasEmployee ? "Sim" : "Nao"} />

        <p className="mt-6 text-xs uppercase text-slate-500">Informativo (nao vai na declaracao)</p>
        <Row label="Despesas do ano" value={formatBRL(r.expensesCents)} />
        <Row label="Resultado (receitas − despesas)" value={formatBRL(r.resultCents)} />
        <Row label={`Uso do limite (${formatBRL(r.mei.limitCents)})`} value={`${r.mei.percent.toLocaleString("pt-BR")}%`} />

        <div className="no-print mt-6 flex flex-wrap gap-2">
          <a className="btn-primary" href={`/api/reports/dasn?year=${year}&format=csv`}>Baixar CSV</a>
          <PrintButton />
        </div>
      </section>
    </div>
  );
}
