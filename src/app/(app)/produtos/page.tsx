import ProductsView from "@/components/ProductsView";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const metadata = { title: "Produtos e servicos" };

export default async function ProdutosPage() {
  const user = await requireUser();
  const items = await prisma.productService.findMany({
    where: { userId: user.id, active: true },
    orderBy: { name: "asc" },
    select: { id: true, type: true, name: true, sku: true, priceCents: true, costCents: true, stockQty: true, minStock: true },
  });
  return <ProductsView items={items} />;
}
