"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client-api";
import TransactionModal from "./TransactionModal";

const NAV = [
  { href: "/dashboard", label: "Painel", icon: "▦" },
  { href: "/transacoes", label: "Caixa", icon: "⇅" },
  { href: "/clientes", label: "Clientes", icon: "☺" },
  { href: "/produtos", label: "Estoque", icon: "▤" },
  { href: "/relatorios", label: "DASN", icon: "▧" },
];

export interface ShellOptions {
  customers: { id: string; name: string }[];
  products: { id: string; name: string; type: "PRODUCT" | "SERVICE"; priceCents: number; stockQty: number | null }[];
}

export default function AppShell({
  user,
  options,
  children,
}: {
  user: { name: string; razaoSocial: string };
  options: ShellOptions;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen md:flex">
      {/* Sidebar (desktop) */}
      <aside className="no-print hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <div className="mb-6 px-2">
          <p className="text-lg font-bold text-brand-700">Controlei</p>
          <p className="truncate text-xs text-slate-500" title={user.razaoSocial}>{user.razaoSocial}</p>
        </div>
        <button onClick={() => setOpen(true)} className="btn-primary mb-4 w-full">+ Novo lancamento</button>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                pathname.startsWith(n.href) ? "bg-brand-50 font-semibold text-brand-700" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span aria-hidden className="w-4 text-center">{n.icon}</span>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 pt-3">
          <p className="truncate px-2 text-sm font-medium">{user.name}</p>
          <button onClick={logout} className="btn-ghost mt-1 w-full justify-start px-2">Sair</button>
        </div>
      </aside>

      {/* Header (mobile) */}
      <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur md:hidden">
        <p className="font-bold text-brand-700">Controlei</p>
        <button onClick={logout} className="text-sm text-slate-500">Sair</button>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-28 md:p-8">{children}</main>

      {/* Botao flutuante + navegacao inferior (mobile) */}
      <button
        onClick={() => setOpen(true)}
        aria-label="Novo lancamento"
        className="no-print fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-3xl text-white shadow-lg md:hidden"
      >
        +
      </button>
      <nav className="no-print fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white md:hidden">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex flex-col items-center py-2 text-[11px] ${
              pathname.startsWith(n.href) ? "font-semibold text-brand-700" : "text-slate-500"
            }`}
          >
            <span aria-hidden className="text-lg leading-none">{n.icon}</span>
            {n.label}
          </Link>
        ))}
      </nav>

      <TransactionModal open={open} onClose={() => setOpen(false)} options={options} />
    </div>
  );
}
