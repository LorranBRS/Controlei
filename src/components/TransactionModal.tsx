"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Modal from "./Modal";
import Alert from "./Alert";
import type { ShellOptions } from "./AppShell";
import { api, ApiError } from "@/lib/client-api";
import { todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS } from "@/lib/labels";
import type { MeiStatus } from "@/lib/mei";

type Type = "INCOME" | "EXPENSE";

const empty = () => ({
  amount: "",
  description: "",
  category: "",
  date: todayISO(),
  status: "PAID" as "PAID" | "PENDING",
  revenueKind: "" as "" | "COMMERCE_INDUSTRY" | "SERVICES",
  paymentMethod: "Pix",
  customerId: "",
  productServiceId: "",
  quantity: "1",
});

export default function TransactionModal({
  open,
  onClose,
  options,
}: {
  open: boolean;
  onClose: () => void;
  options: ShellOptions;
}) {
  const router = useRouter();
  const [type, setType] = useState<Type>("INCOME");
  const [form, setForm] = useState(empty);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null); // aviso que exige confirmacao
  const [result, setResult] = useState<MeiStatus | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(empty());
      setError(null);
      setConfirm(null);
      setResult(null);
    }
  }, [open]);

  const categories = type === "INCOME" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const product = useMemo(
    () => options.products.find((p) => p.id === form.productServiceId),
    [options.products, form.productServiceId],
  );

  const set = <K extends keyof ReturnType<typeof empty>>(k: K, v: ReturnType<typeof empty>[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  function pickProduct(id: string) {
    const p = options.products.find((x) => x.id === id);
    setForm((f) => ({
      ...f,
      productServiceId: id,
      description: p && !f.description ? p.name : f.description,
      amount: p && type === "INCOME" && !f.amount ? ((p.priceCents * Number(f.quantity || 1)) / 100).toFixed(2).replace(".", ",") : f.amount,
      category: p && !f.category ? (p.type === "SERVICE" ? "Prestacao de servico" : type === "INCOME" ? "Venda de produto" : "Compra de mercadoria") : f.category,
    }));
  }

  async function submit(confirmExceed = false) {
    setSaving(true);
    setError(null);
    try {
      const res = await api<{ mei: MeiStatus }>("/api/transactions", {
        method: "POST",
        body: {
          ...form,
          type,
          revenueKind: type === "INCOME" ? form.revenueKind || undefined : undefined,
          quantity: form.productServiceId ? form.quantity : undefined,
          confirmExceed,
        },
      });
      router.refresh();
      if (type === "INCOME" && res.mei.level !== "ok") {
        setResult(res.mei); // mostra o alerta antes de fechar
      } else {
        onClose();
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && (e.body.code === "MEI_LIMIT_EXCEEDED" || e.body.code === "LOW_STOCK")) {
        setConfirm(e.message);
      } else if (e instanceof ApiError && e.body.details) {
        const first = Object.entries(e.body.details as Record<string, string[]>)[0];
        setError(first ? `${first[0]}: ${first[1][0]}` : e.message);
      } else {
        setError((e as Error).message);
      }
    } finally {
      setSaving(false);
    }
  }

  if (result) {
    return (
      <Modal open={open} onClose={onClose} title="Lancamento salvo">
        <Alert tone={result.level === "atencao" ? "warning" : "danger"}>
          <strong>Limite MEI: {result.percent.toLocaleString("pt-BR")}%</strong>
          <br />
          {result.message}
        </Alert>
        <button className="btn-primary mt-4 w-full" onClick={onClose}>Entendi</button>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Novo lancamento">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
        className="space-y-3"
      >
        {/* Entrada / Saida */}
        <div className="grid grid-cols-2 gap-2">
          {(["INCOME", "EXPENSE"] as const).map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => {
                setType(t);
                set("category", "");
              }}
              className={`btn border ${
                type === t
                  ? t === "INCOME"
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                    : "border-rose-500 bg-rose-50 text-rose-700"
                  : "border-slate-200 text-slate-500"
              }`}
            >
              {t === "INCOME" ? "↑ Entrada" : "↓ Saida"}
            </button>
          ))}
        </div>

        <div>
          <label className="label" htmlFor="amount">Valor (R$)</label>
          <input
            id="amount"
            className="input text-lg font-semibold"
            inputMode="decimal"
            placeholder="0,00"
            autoFocus
            required
            value={form.amount}
            onChange={(e) => set("amount", e.target.value.replace(/[^\d.,]/g, ""))}
          />
        </div>

        {options.products.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="label" htmlFor="product">Produto/servico (opcional)</label>
              <select id="product" className="input" value={form.productServiceId} onChange={(e) => pickProduct(e.target.value)}>
                <option value="">—</option>
                {options.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.type === "PRODUCT" ? `(est. ${p.stockQty ?? 0})` : ""} · {formatBRL(p.priceCents)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="qty">Qtd.</label>
              <input id="qty" className="input" type="number" min={1} disabled={!form.productServiceId}
                value={form.quantity} onChange={(e) => set("quantity", e.target.value)} />
            </div>
          </div>
        )}

        <div>
          <label className="label" htmlFor="desc">Descricao</label>
          <input id="desc" className="input" required maxLength={200} placeholder="Ex.: Venda para Maria"
            value={form.description} onChange={(e) => set("description", e.target.value)} />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="cat">Categoria</label>
            <select id="cat" className="input" required value={form.category} onChange={(e) => set("category", e.target.value)}>
              <option value="">Selecione</option>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="date">Data</label>
            <input id="date" type="date" className="input" required value={form.date} onChange={(e) => set("date", e.target.value)} />
          </div>
        </div>

        {type === "INCOME" && !product && (
          <fieldset>
            <legend className="label">Tipo de receita (DASN-SIMEI)</legend>
            <div className="grid grid-cols-2 gap-2">
              {([["COMMERCE_INDUSTRY", "Comercio / Industria"], ["SERVICES", "Servicos"]] as const).map(([v, l]) => (
                <label key={v} className={`chip cursor-pointer text-center ${form.revenueKind === v ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200"}`}>
                  <input type="radio" name="rk" className="sr-only" required checked={form.revenueKind === v} onChange={() => set("revenueKind", v)} />
                  {l}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="customer">{type === "INCOME" ? "Cliente" : "Fornecedor"} (opcional)</label>
            <select id="customer" className="input" value={form.customerId} onChange={(e) => set("customerId", e.target.value)}>
              <option value="">—</option>
              {options.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="pm">Forma de pagamento</label>
            <select id="pm" className="input" value={form.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value)}>
              {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.status === "PENDING"} onChange={(e) => set("status", e.target.checked ? "PENDING" : "PAID")} />
          Ainda nao foi {type === "INCOME" ? "recebido" : "pago"} (pendente)
        </label>

        {error && <Alert tone="danger">{error}</Alert>}

        {confirm ? (
          <div className="space-y-2">
            <Alert tone="danger">{confirm}</Alert>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-ghost border border-slate-200" onClick={() => setConfirm(null)}>Revisar</button>
              <button type="button" className="btn bg-rose-600 text-white hover:bg-rose-700" disabled={saving} onClick={() => submit(true)}>
                Lancar mesmo assim
              </button>
            </div>
          </div>
        ) : (
          <button className="btn-primary w-full py-3" disabled={saving}>{saving ? "Salvando..." : "Salvar lancamento"}</button>
        )}
      </form>
    </Modal>
  );
}
