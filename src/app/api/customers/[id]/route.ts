import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route, requireApiUser, HttpError } from "@/lib/api";
import { customerSchema } from "@/lib/validators";

type Ctx = { params: { id: string } };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const user = await requireApiUser();
  const data = customerSchema.partial().parse(await req.json());
  const { count } = await prisma.customer.updateMany({ where: { id: params.id, userId: user.id }, data });
  if (!count) throw new HttpError(404, "Cadastro nao encontrado");
  return NextResponse.json({ ok: true });
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const user = await requireApiUser();
  const { count } = await prisma.customer.deleteMany({ where: { id: params.id, userId: user.id } });
  if (!count) throw new HttpError(404, "Cadastro nao encontrado");
  return NextResponse.json({ ok: true });
});
