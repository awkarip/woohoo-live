import { agentProblem, bonusProblem, diamondsPerHour, missingForBonus, type AgentRow, type BonusRules, type CreatorRow } from "@/domain/creator";
import { formatDuration, formatMinutes, formatNumber, formatRupiah } from "@/lib/format";
import type { Slip } from "./slip";

/** Misalnya "Kurang 4 hari dan 15:00 jam live untuk bonus pertama." */
export function missingText(row: CreatorRow, rules: BonusRules | null): string | null {
  if (!rules || !row.isFilled || row.paid || row.bonus.net > 0) return null;
  const { diamonds, days, minutes } = missingForBonus(row.input, rules);
  const parts = [
    diamonds > 0 && `${formatNumber(diamonds)} Berlian`,
    days > 0 && `${days} hari`,
    minutes > 0 && `${formatMinutes(minutes)} jam live`,
  ].filter((part) => part !== false);
  return parts.length ? `Kurang ${parts.join(", ")} untuk bonus pertama.` : null;
}

const emptyMoney = { deductions: [], deductionTotal: 0, advance: 0, advanceRemaining: 0 };

export function creatorSlip(row: CreatorRow, rules: BonusRules | null): Slip {
  const { creator, agentName, input, bonus, paid } = row;
  const perHour = diamondsPerHour(input);
  const missing = missingText(row, rules);
  return {
    ...emptyMoney,
    kind: "creator",
    title: "Slip bonus",
    id: creator.id,
    name: creator.name,
    role: `@${creator.username}`,
    factsTitle: "Hasil live sebulan",
    facts: [
      ["Berlian", formatNumber(input.diamonds)],
      ["Hari live", `${input.days} hari`],
      ["Jam live", formatDuration(input.liveMin)],
      ["Berlian per jam", perHour === null ? "-" : formatNumber(perHour)],
      ["Sub agent", agentName || "-"],
    ],
    income: [[bonus.net > 0 ? `Tier ${bonus.tier}, target ${formatNumber(bonus.reached)} Berlian` : "Bonus target", bonus.net]],
    gross: bonus.net,
    net: bonus.net,
    netLabel: "Bonus",
    note: input.note,
    paid,
    problem: paid ? null : bonusProblem(row),
    warnings: missing ? [missing] : [],
  };
}

export function agentSlip(row: AgentRow): Slip {
  const { agent, parentName, creators, diamonds, input, paid } = row;
  const net = paid?.net ?? input.amount;
  return {
    ...emptyMoney,
    kind: "agent",
    title: "Slip agen",
    id: agent.id,
    name: agent.name,
    role: parentName ? `Dibina ${parentName}` : "Sub agent",
    factsTitle: "Host yang dibina",
    facts: [
      ["Jumlah host", `${creators} orang`],
      ["Total Berlian", formatNumber(diamonds)],
      ["Bonus untuk host", formatRupiah(row.bonus)],
    ],
    income: [["Bayaran agen", net]],
    gross: net,
    net,
    netLabel: "Bayaran",
    note: input.note,
    paid,
    problem: paid ? null : agentProblem(row),
    warnings: [],
  };
}
