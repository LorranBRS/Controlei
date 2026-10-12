import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, startSession } from "@/lib/auth";
import { route, HttpError } from "@/lib/api";
import { registerSchema } from "@/lib/validators";
import { isoToDate } from "@/lib/dates";

export const POST = route(async (req) => {
  const data = registerSchema.parse(await req.json());

  const exists = await prisma.user.findFirst({
    where: { OR: [{ email: data.email }, { cnpj: data.cnpj }] },
    select: { id: true },
  });
  // Mensagem generica para nao revelar quais e-mails/CNPJs ja existem
  if (exists) throw new HttpError(409, "Nao foi possivel concluir o cadastro com esses dados.");

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      passwordHash: await hashPassword(data.password),
      cnpj: data.cnpj,
      razaoSocial: data.razaoSocial,
      openingDate: isoToDate(data.openingDate),
    },
  });

  await startSession(user);
  return NextResponse.json({ ok: true }, { status: 201 });
});
