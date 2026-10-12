import { z } from "zod";
import { isValidCNPJ, onlyDigits } from "./cnpj";
import { parseBRLToCents } from "./money";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data invalida (AAAA-MM-DD)");

/** Aceita "1.234,56" | "1234.56" | 1234.56 e devolve centavos */
const money = (opts: { allowZero?: boolean } = {}) =>
  z.union([z.string(), z.number()]).transform((v, ctx) => {
    const cents = parseBRLToCents(v);
    if (Number.isNaN(cents) || cents < 0 || (!opts.allowZero && cents === 0)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Valor invalido" });
      return z.NEVER;
    }
    if (cents > 100_000_000_00) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Valor muito alto" });
      return z.NEVER;
    }
    return cents;
  });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email("E-mail invalido").max(160),
  password: z
    .string()
    .min(8, "Minimo de 8 caracteres")
    .max(72)
    .regex(/[A-Za-z]/, "Use ao menos uma letra")
    .regex(/\d/, "Use ao menos um numero"),
  cnpj: z
    .string()
    .transform(onlyDigits)
    .refine(isValidCNPJ, "CNPJ invalido"),
  razaoSocial: z.string().trim().min(2).max(160),
  openingDate: isoDate,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});

export const transactionSchema = z
  .object({
    type: z.enum(["INCOME", "EXPENSE"]),
    status: z.enum(["PAID", "PENDING", "CANCELED"]).default("PAID"),
    description: z.string().trim().min(1, "Informe uma descricao").max(200),
    category: z.string().trim().min(1, "Informe a categoria").max(60),
    amount: money(),
    date: isoDate,
    revenueKind: z.enum(["COMMERCE_INDUSTRY", "SERVICES"]).optional(),
    paymentMethod: optionalText(30),
    customerId: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
    productServiceId: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
    quantity: z.coerce.number().int().positive().max(100000).optional(),
    /** O usuario ja viu o alerta de estouro do limite e quer lancar mesmo assim */
    confirmExceed: z.boolean().optional(),
  })
  .transform((data) => ({
    ...data,
    quantity: data.productServiceId ? data.quantity ?? 1 : undefined,
    revenueKind: data.type === "EXPENSE" ? undefined : data.revenueKind,
  }));

export const transactionPatchSchema = z.object({
  status: z.enum(["PAID", "PENDING", "CANCELED"]),
});

export const customerSchema = z.object({
  kind: z.enum(["CUSTOMER", "SUPPLIER", "BOTH"]).default("CUSTOMER"),
  name: z.string().trim().min(2).max(160),
  document: z
    .string()
    .optional()
    .transform((v) => (v ? onlyDigits(v) : undefined))
    .refine((v) => !v || v.length === 11 || v.length === 14, "CPF/CNPJ deve ter 11 ou 14 digitos"),
  email: z.string().trim().email().max(160).optional().or(z.literal("").transform(() => undefined)),
  phone: optionalText(20),
  notes: optionalText(500),
});

export const productSchema = z
  .object({
    type: z.enum(["PRODUCT", "SERVICE"]).default("PRODUCT"),
    name: z.string().trim().min(2).max(160),
    sku: optionalText(40),
    price: money({ allowZero: true }),
    cost: money({ allowZero: true }).optional(),
    stockQty: z.coerce.number().int().min(0).optional(),
    minStock: z.coerce.number().int().min(0).optional(),
  })
  .transform((d) => ({
    ...d,
    stockQty: d.type === "SERVICE" ? undefined : d.stockQty ?? 0,
    minStock: d.type === "SERVICE" ? undefined : d.minStock,
  }));

export type TransactionInput = z.infer<typeof transactionSchema>;
