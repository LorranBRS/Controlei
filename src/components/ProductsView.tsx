"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Alert from "./Alert";
import Modal from "./Modal";
import { api } from "@/lib/client-api";
import { formatBRL } from "@/lib/money";

interface Item {
  id: string;
  type: "PRODUCT" | "SERVICE";
  name: string;
  sku: string | null;
  priceCents: number;
  costCents: number | null;
  stockQty: number | null;
  minStock: number | null;
}

const blank = { type: "PRODUCT" as Item["type"], name: "", sku: "", price: "", cost: "", stockQty: "0", minStock: "" };

export default function ProductsView({ items }: { items: Item[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/products", {
        method: "POST",
        body: {
          ...form,
          cost: form.cost || undefined,
          stockQty: form.type === "PRODUCT" ? form.stockQty : undefined,
          minStock: form.type === "PRODUCT" && form.minStock ? form.minStock : undefined,
        },
      });
      setOpen(false);
      setForm(blank);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(id: string) {
    if (!confirm("Desativar este item? O historico de vendas sera mantido.")) return;
    await api(`/api/products/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Produtos e servicos</h1>
          <p className="text-sm text-slate-500">O estoque baixa sozinho quando voce lanca uma venda com o produto.</p>
        </div>
        <button className="btn-primary" onClick={() => setOpen(true)}>+ Cadastrar</button>
      </div>

      <section className="card overflow-x-auto">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Nenhum item cadastrado.</p>
        ) : (
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                <th className="py-2">Item</th>
                <th className="text-right">Preco</th>
                <th className="text-right">Margem</th>
                <th className="text-right">Estoque</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((p) => {
                const low = p.type === "PRODUCT" && p.minStock !== null && (p.stockQty ?? 0) <= p.minStock;
                const margin = p.costCents && p.priceCents ? Math.round(((p.priceCents - p.costCents) / p.priceCents) * 100) : null;
                return (
                  <tr key={p.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.type === "PRODUCT" ? "Produto" : "Servico"}{p.sku && ` · ${p.sku}`}</p>
                    </td>
                    <td className="text-right tabular-nums">{formatBRL(p.priceCents)}</td>
                    <td className="text-right tabular-nums text-slate-500">{margin !== null ? `${margin}%` : "—"}</td>
                    <td className={`text-right tabular-nums ${low ? "font-bold text-rose-600" : ""}`}>
                      {p.type === "PRODUCT" ? p.stockQty ?? 0 : "—"}
                      {low && <span className="ml-1 text-xs">baixo</span>}
                    </td>
                    <td className="text-right">
                      <button className="text-xs text-rose-600 hover:underline" onClick={() => remove(p.id)}>Desativar</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <Modal open={open} onClose={() => setOpen(false)} title="Novo produto ou servico">
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(["PRODUCT", "SERVICE"] as const).map((t) => (
              <button type="button" key={t} onClick={() => setForm({ ...form, type: t })}
                className={`chip ${form.type === t ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200"}`}>
                {t === "PRODUCT" ? "Produto" : "Servico"}
              </button>
            ))}
          </div>
          <div>
            <label className="label" htmlFor="p-name">Nome</label>
            <input id="p-name" className="input" required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="p-price">Preco de venda (R$)</label>
              <input id="p-price" className="input" inputMode="decimal" required placeholder="0,00" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="p-cost">Custo (R$, opcional)</label>
              <input id="p-cost" className="input" inputMode="decimal" placeholder="0,00" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
            </div>
          </div>
          {form.type === "PRODUCT" && (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="label" htmlFor="p-stock">Estoque atual</label>
                <input id="p-stock" className="input" type="number" min={0} value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="p-min">Avisar abaixo de</label>
                <input id="p-min" className="input" type="number" min={0} value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="p-sku">Codigo</label>
                <input id="p-sku" className="input" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              </div>
            </div>
          )}
          {error && <Alert tone="danger">{error}</Alert>}
          <button className="btn-primary w-full">Salvar</button>
        </form>
      </Modal>
    </div>
  );
}
