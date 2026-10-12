import type { Transaction } from "@prisma/client";
import { dateToISO } from "./dates";
import type { TxRow } from "@/components/TransactionsTable";

export function toTxRow(t: Transaction & { customer: { name: string } | null }): TxRow {
  return {
    id: t.id,
    type: t.type,
    status: t.status,
    description: t.description,
    category: t.category,
    amountCents: t.amountCents,
    date: dateToISO(t.date),
    customerName: t.customer?.name ?? null,
  };
}
