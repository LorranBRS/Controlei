import AppShell from "@/components/AppShell";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [customers, products] = await Promise.all([
    prisma.customer.findMany({ where: { userId: user.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.productService.findMany({
      where: { userId: user.id, active: true },
      select: { id: true, name: true, type: true, priceCents: true, stockQty: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <AppShell user={{ name: user.name, razaoSocial: user.razaoSocial }} options={{ customers, products }}>
      {children}
    </AppShell>
  );
}
