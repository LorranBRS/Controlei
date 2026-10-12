import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route, requireApiUser } from "@/lib/api";
import { customerSchema } from "@/lib/validators";

export const GET = route(async () => {
  const user = await requireApiUser();
  const items = await prisma.customer.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } });
  return NextResponse.json({ items });
});

export const POST = route(async (req) => {
  const user = await requireApiUser();
  const data = customerSchema.parse(await req.json());
  const item = await prisma.customer.create({ data: { ...data, userId: user.id } });
  return NextResponse.json({ item }, { status: 201 });
});
