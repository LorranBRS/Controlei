import CustomersView from "@/components/CustomersView";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const metadata = { title: "Clientes e fornecedores" };

export default async function ClientesPage() {
  const user = await requireUser();
  const items = await prisma.customer.findMany({
    where: { userId: user.id },
    orderBy: { name: "asc" },
    select: { id: true, kind: true, name: true, document: true, email: true, phone: true },
  });
  return <CustomersView items={items} />;
}
