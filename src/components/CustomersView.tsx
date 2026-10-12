"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Alert from "./Alert";
import Modal from "./Modal";
import { api } from "@/lib/client-api";
import { PARTY_LABEL } from "@/lib/labels";

interface Item {
  id: string;
  kind: keyof typeof PARTY_LABEL;
  name: string;
  document: string | null;
  email: string | null;
  phone: string | null;
}

const blank = { kind: "CUSTOMER" as Item["kind"], name: "", document: "", email: "", phone: "", notes: "" };

export default function CustomersView({ items }: { items: Item[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/customers", { method: "POST", body: form });
      setOpen(false);
      setForm(blank);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(id: string) {
    if (!confirm("Excluir este cadastro? Os lancamentos vinculados serao mantidos.")) return;
    await api(`/api/customers/${id}`, { method: "DELETE" });
    router.refresh();
  }

  const list = items.filter((i) => i.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Clientes e fornecedores</h1>
        <button className="btn-primary" onClick={() => setOpen(true)}>+ Cadastrar</button>
      </div>
      <section className="card">
        <input className="input mb-3" placeholder="Buscar por nome..." value={q} onChange={(e) => setQ(e.target.value)} />
        {list.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Nenhum cadastro.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{c.name}</p>
                  <p className="text-xs text-slate-500">
                    {PARTY_LABEL[c.kind]}
                    {c.phone && ` · ${c.phone}`}
                    {c.email && ` · ${c.email}`}
                  </p>
                </div>
                <div className="flex shrink-0 gap-3 text-xs">
                  {c.phone && (
                    <a className="text-emerald-700 hover:underline" target="_blank" rel="noopener noreferrer"
                      href={`https://wa.me/55${c.phone.replace(/\D/g, "")}`}>WhatsApp</a>
                  )}
                  <button className="text-rose-600 hover:underline" onClick={() => remove(c.id)}>Excluir</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={open} onClose={() => setOpen(false)} title="Novo cadastro">
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(PARTY_LABEL) as Item["kind"][]).map((k) => (
              <button type="button" key={k} onClick={() => setForm({ ...form, kind: k })}
                className={`chip ${form.kind === k ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200"}`}>
                {k === "BOTH" ? "Ambos" : PARTY_LABEL[k]}
              </button>
            ))}
          </div>
          <div>
            <label className="label" htmlFor="c-name">Nome</label>
            <input id="c-name" className="input" required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="c-phone">Telefone / WhatsApp</label>
              <input id="c-phone" className="input" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="c-doc">CPF/CNPJ (opcional)</label>
              <input id="c-doc" className="input" inputMode="numeric" value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="c-email">E-mail (opcional)</label>
            <input id="c-email" className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
          <button className="btn-primary w-full">Salvar</button>
        </form>
      </Modal>
    </div>
  );
}
