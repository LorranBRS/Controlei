import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkPassword, startSession } from "@/lib/auth";
import { route, HttpError } from "@/lib/api";
import { loginSchema } from "@/lib/validators";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";

// Hash "falso" para gastar o mesmo tempo quando o e-mail nao existe (evita enumeracao por tempo)
const DUMMY_HASH = "$2a$12$i7KBy7JLojbO.sW1s4JZkei8TwERCIWO0g1iYJHpCZgyyIJTmQB82";

export const POST = route(async (req) => {
  const { email, password } = loginSchema.parse(await req.json());

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const key = `login:${ip}:${email}`;
  const limit = rateLimit(key, 5, 15 * 60 * 1000);
  if (!limit.ok) {
    throw new HttpError(429, `Muitas tentativas. Tente novamente em ${Math.ceil(limit.retryAfterSec / 60)} min.`);
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await checkPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) throw new HttpError(401, "E-mail ou senha incorretos.");

  resetRateLimit(key);
  await startSession(user);
  return NextResponse.json({ ok: true });
});
