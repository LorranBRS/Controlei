import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route, requireApiUser } from "@/lib/api";
import { productSchema } from "@/lib/validators";

export const GET = route(async () => {
  const user = await requireApiUser();
  const items = await prisma.productService.findMany({
    where: { userId: user.id, active: true },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ items });
});

export const POST = route(async (req) => {
  const user = await requireApiUser();
  const { price, cost, ...rest } = productSchema.parse(await req.json());
  const item = await prisma.productService.create({
    data: { ...rest, priceCents: price, costCents: cost, userId: user.id },
  });
  return NextResponse.json({ item }, { status: 201 });
});
