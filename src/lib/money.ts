const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

/**
 * Converte "1.234,56", "1234,56", "1234.56" ou 1234.56 em centavos.
 * Retorna NaN se o valor for invalido.
 */
export function parseBRLToCents(value: string | number): number {
  if (typeof value === "number") return Math.round(value * 100);
  let s = value.trim().replace(/[R$\s]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}
