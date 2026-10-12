/**
 * Regras do limite de faturamento do MEI.
 *
 * - Limite anual padrao: R$ 81.000,00 (configuravel por usuario, caso a lei mude).
 * - No ano de abertura, o limite e proporcional: (limite / 12) x meses de atividade,
 *   contando o mes de abertura inteiro.
 * - Ate 20% acima do limite: continua MEI no ano, mas paga DAS complementar sobre o excesso
 *   e vira ME no ano seguinte.
 * - Mais de 20% acima: desenquadramento retroativo a janeiro (ou a data de abertura).
 */

export const DEFAULT_ANNUAL_LIMIT_CENTS = 8_100_000;
export const MEI_TOLERANCE = 0.2;

export type MeiLevel = "ok" | "atencao" | "critico" | "excedido" | "desenquadrado";

export interface MeiStatus {
  revenueCents: number;
  limitCents: number;
  toleranceLimitCents: number;
  remainingCents: number;
  percent: number; // 0-100+ (pode passar de 100)
  level: MeiLevel;
  message: string;
}

export function proportionalLimitCents(annualLimitCents: number, openingDate: Date, year: number): number {
  const openingYear = openingDate.getUTCFullYear();
  if (openingYear > year) return 0;
  if (openingYear < year) return annualLimitCents;
  const activeMonths = 12 - openingDate.getUTCMonth(); // abriu em janeiro = 12 meses
  return Math.round((annualLimitCents / 12) * activeMonths);
}

export function meiStatus(revenueCents: number, limitCents: number): MeiStatus {
  const toleranceLimitCents = Math.round(limitCents * (1 + MEI_TOLERANCE));
  const percent = limitCents > 0 ? (revenueCents / limitCents) * 100 : 0;

  let level: MeiLevel = "ok";
  let message = "Faturamento dentro do limite do MEI.";
  if (revenueCents > toleranceLimitCents) {
    level = "desenquadrado";
    message =
      "Faturamento passou mais de 20% do limite. Risco de desenquadramento retroativo: procure um contador.";
  } else if (revenueCents > limitCents) {
    level = "excedido";
    message = "Limite ultrapassado (ate 20%). Havera DAS complementar sobre o excesso e migracao para ME no proximo ano.";
  } else if (percent >= 90) {
    level = "critico";
    message = "Voce ja usou mais de 90% do limite anual. Planeje os proximos faturamentos.";
  } else if (percent >= 70) {
    level = "atencao";
    message = "Voce passou de 70% do limite anual. Acompanhe de perto.";
  }

  return {
    revenueCents,
    limitCents,
    toleranceLimitCents,
    remainingCents: Math.max(limitCents - revenueCents, 0),
    percent: Math.round(percent * 10) / 10,
    level,
    message,
  };
}
