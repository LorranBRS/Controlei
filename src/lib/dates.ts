// Todas as datas de lancamento sao "dia civil" (UTC meia-noite no banco).
// O "hoje" e calculado no fuso de Brasilia para nao virar o dia antes da hora.

export const TZ = "America/Sao_Paulo";

export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function isoToDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

export function dateToISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function formatDateBR(d: Date | string): string {
  const iso = typeof d === "string" ? d : dateToISO(d);
  const [y, m, day] = iso.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
}

export function yearRange(year: number) {
  return { gte: isoToDate(`${year}-01-01`), lt: isoToDate(`${year + 1}-01-01`) };
}

export function monthRange(year: number, month: number /* 1-12 */) {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return { gte: start, lt: end };
}

export const MONTHS_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
