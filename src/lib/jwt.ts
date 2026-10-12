// Compativel com Edge Runtime (usado no middleware). Nao importar Prisma aqui.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "controlei_session";
export const SESSION_MAX_AGE = 60 * 60 * 8; // 8 horas

export interface SessionPayload {
  sub: string; // id do usuario
  ver: number; // tokenVersion do usuario
}

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET ausente ou curto (minimo 32 caracteres). Veja .env.example");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ver: payload.ver })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.ver !== "number") return null;
    return { sub: payload.sub, ver: payload.ver };
  } catch {
    return null;
  }
}
