"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import Alert from "./Alert";
import { api, ApiError } from "@/lib/client-api";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api(mode === "login" ? "/api/auth/login" : "/api/auth/register", { method: "POST", body });
      const next = params.get("next");
      // So aceita caminho interno (evita open redirect)
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.body.details) {
        setError(Object.values(err.body.details as Record<string, string[]>).flat()[0] ?? err.message);
      } else setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm p-6">
        <p className="text-2xl font-bold text-brand-700">Controlei</p>
        <p className="mb-6 text-sm text-slate-500">
          {mode === "login" ? "Entre para acessar seu painel" : "Crie sua conta MEI em 1 minuto"}
        </p>

        {params.get("expired") && <div className="mb-4"><Alert tone="info">Sua sessao expirou. Entre novamente.</Alert></div>}

        <form onSubmit={onSubmit} className="space-y-3">
          {mode === "register" && (
            <>
              <Field name="name" label="Seu nome" autoComplete="name" />
              <Field name="razaoSocial" label="Razao social" />
              <Field name="cnpj" label="CNPJ" inputMode="numeric" placeholder="00.000.000/0000-00" />
              <Field name="openingDate" label="Data de abertura do CNPJ" type="date" />
            </>
          )}
          <Field name="email" label="E-mail" type="email" autoComplete="email" />
          <div>
            <label className="label" htmlFor="password">Senha</label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPass ? "text" : "password"}
                className="input pr-16"
                required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
              <button type="button" onClick={() => setShowPass((s) => !s)}
                className="absolute inset-y-0 right-2 text-xs text-slate-500" aria-label={showPass ? "Ocultar senha" : "Mostrar senha"}>
                {showPass ? "Ocultar" : "Mostrar"}
              </button>
            </div>
            {mode === "register" && <p className="mt-1 text-xs text-slate-500">Minimo 8 caracteres, com letras e numeros.</p>}
          </div>

          {error && <Alert tone="danger">{error}</Alert>}

          <button className="btn-primary w-full py-3" disabled={loading}>
            {loading ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-500">
          {mode === "login" ? (
            <>Nao tem conta? <Link className="text-brand-600 hover:underline" href="/cadastro">Cadastre-se</Link></>
          ) : (
            <>Ja tem conta? <Link className="text-brand-600 hover:underline" href="/login">Entrar</Link></>
          )}
        </p>
      </div>
    </div>
  );
}

function Field(props: { name: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const { label, ...rest } = props;
  return (
    <div>
      <label className="label" htmlFor={props.name}>{label}</label>
      <input id={props.name} className="input" required {...rest} />
    </div>
  );
}
