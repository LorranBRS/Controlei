"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/client-api";
import { formatDateBR } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { STATUS_LABEL } from "@/lib/labels";

export interface TxRow {
  id: string;
  type: "INCOME" | "EXPENSE";
  status: "PAID" | "PENDING" | "CANCELED";
  description: string;
  category: string;
  amountCents: number;
  date: string; // ISO
  customerName: string | null;
}

const FILTERS = [
  { key: "all", label: "Todas" },
  { key: "INCOME", label: "Entradas" },
  { key: "EXPENSE", label: "Saidas" },
  { key: "PENDING", label: "Pendentes" },
] as const;

const STATUS_STYLE = {
  PAID: "bg-emerald-50 text-emerald-700",
  PENDING: "bg-amber-50 text-amber-700",
  CANCELED: "bg-slate-100 text-slate-500 line-through",
};

export default function TransactionsTable({ rows, compact = false }: { rows: TxRow[]; compact?: boolean }) {
  const router = useRouter();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "PENDING" && r.status !== "PENDING") return false;
      if ((filter === "INCOME" || filter === "EXPENSE") && r.type !== filter) return false;
      if (term && !`${r.description} ${r.category} ${r.customerName ?? ""}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [rows, filter, q]);

  async function act(id: string, action: "pay" | "cancel" | "delete") {
    if (action === "delete" && !confirm("Excluir este lancamento? Essa acao nao pode ser desfeita.")) return;
    setBusy(id);
    try {
      if (action === "delete") await api(`/api/transactions/${id}`, { method: "DELETE" });
      else await api(`/api/transactions/${id}`, { method: "PATCH", body: { status: action === "pay" ? "PAID" : "CANCELED" } });
      router.refresh();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`chip ${filter === f.key ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input className="input sm:w-56" placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar lancamentos" />
      </div>

      {visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">
          {rows.length === 0 ? "Nenhum lancamento ainda. Toque em “+” para registrar o primeiro." : "Nada encontrado com esses filtros."}
        </p>
      ) : (
        <>
          {/* Desktop: tabela */}
          <table className="hidden w-full text-sm md:table">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                <th className="py-2">Data</th>
                <th>Descricao</th>
                {!compact && <th>Categoria</th>}
                <th>Status</th>
                <th className="text-right">Valor</th>
                <th className="w-32" />
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 tabular-nums text-slate-500">{formatDateBR(r.date)}</td>
                  <td>
                    <p className="font-medium">{r.description}</p>
                    {r.customerName && <p className="text-xs text-slate-500">{r.customerName}</p>}
                  </td>
                  {!compact && <td className="text-slate-600">{r.category}</td>}
                  <td><span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span></td>
                  <td className={`text-right font-semibold tabular-nums ${r.type === "INCOME" ? "text-emerald-600" : "text-rose-600"}`}>
                    {r.type === "INCOME" ? "+" : "−"} {formatBRL(r.amountCents)}
                  </td>
                  <td className="text-right">
                    <RowActions row={r} busy={busy === r.id} onAct={act} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Mobile: lista em cards */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {visible.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.description}</p>
                  <p className="text-xs text-slate-500">
                    {formatDateBR(r.date)} · {r.category}
                    {r.status !== "PAID" && <span className={`ml-2 rounded-full px-1.5 ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`whitespace-nowrap font-semibold tabular-nums ${r.type === "INCOME" ? "text-emerald-600" : "text-rose-600"}`}>
                    {r.type === "INCOME" ? "+" : "−"} {formatBRL(r.amountCents)}
                  </p>
                  <RowActions row={r} busy={busy === r.id} onAct={act} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function RowActions({ row, busy, onAct }: { row: TxRow; busy: boolean; onAct: (id: string, a: "pay" | "cancel" | "delete") => void }) {
  return (
    <span className="inline-flex gap-2 text-xs">
      {row.status === "PENDING" && (
        <button disabled={busy} onClick={() => onAct(row.id, "pay")} className="text-emerald-700 hover:underline">
          {row.type === "INCOME" ? "Recebido" : "Pago"}
        </button>
      )}
      {row.status !== "CANCELED" && (
        <button disabled={busy} onClick={() => onAct(row.id, "cancel")} className="text-slate-500 hover:underline">Cancelar</button>
      )}
      <button disabled={busy} onClick={() => onAct(row.id, "delete")} className="text-rose-600 hover:underline">Excluir</button>
    </span>
  );
}
