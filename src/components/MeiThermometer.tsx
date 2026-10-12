import { formatBRL } from "@/lib/money";
import type { MeiStatus } from "@/lib/mei";

const LEVEL = {
  ok: { bar: "bg-emerald-500", text: "text-emerald-700", label: "Tranquilo" },
  atencao: { bar: "bg-amber-400", text: "text-amber-700", label: "Atencao" },
  critico: { bar: "bg-orange-500", text: "text-orange-700", label: "Critico" },
  excedido: { bar: "bg-rose-500", text: "text-rose-700", label: "Excedido" },
  desenquadrado: { bar: "bg-rose-700", text: "text-rose-800", label: "Desenquadramento" },
} as const;

export default function MeiThermometer({ mei, year }: { mei: MeiStatus; year: number }) {
  const s = LEVEL[mei.level];
  const width = Math.min(mei.percent, 100);
  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Teto MEI {year}</p>
        <span className={`text-xs font-semibold ${s.text}`}>{s.label}</span>
      </div>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${s.text}`}>{mei.percent.toLocaleString("pt-BR")}%</p>
      <div
        className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuenow={mei.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Uso do limite anual do MEI"
      >
        <div className={`h-full rounded-full transition-all ${s.bar}`} style={{ width: `${width}%` }} />
      </div>
      {/* marcas de 70% e 90% */}
      <div className="relative mt-0.5 h-3 text-[10px] text-slate-400">
        <span className="absolute -translate-x-1/2" style={{ left: "70%" }}>70</span>
        <span className="absolute -translate-x-1/2" style={{ left: "90%" }}>90</span>
      </div>
      <p className="text-xs text-slate-500">
        {formatBRL(mei.revenueCents)} de {formatBRL(mei.limitCents)} · resta {formatBRL(mei.remainingCents)}
      </p>
    </div>
  );
}
