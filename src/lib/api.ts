import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getCurrentUser } from "./auth";

export class HttpError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export async function requireApiUser() {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Sessao expirada. Faca login novamente.");
  return user;
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Padroniza erros de todas as rotas: { error, details? } */
export function route<C = unknown>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      // Sinais internos do Next (rota dinamica, redirect) precisam subir intactos
      if (typeof (err as { digest?: unknown })?.digest === "string") throw err;
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message, ...err.extra }, { status: err.status });
      }
      if (err instanceof ZodError) {
        return NextResponse.json(
          { error: "Dados invalidos", details: err.flatten().fieldErrors },
          { status: 422 },
        );
      }
      console.error(err);
      return NextResponse.json({ error: "Erro interno" }, { status: 500 });
    }
  };
}
