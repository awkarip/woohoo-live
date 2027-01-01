import { expect, it } from "vitest";
import { schemeBase } from "@/domain/payroll";
import type { PayrollRules } from "@/domain/payroll-rules";
import { describeRules } from "./describe-rules";

/** Angka karangan, bukan aturan agensi mana pun. */
const rules: PayrollRules = {
  baseMinCoins: 100, basePerCoin: 2.5, baseTier1Coins: 200, baseTier1Pay: 10_000, baseTier2Coins: 300, baseTier2Pay: 20_000,
  baseTier3Pay: 30_000, baseStepPay: 5_000, trainingPay: 7_000, validDayBonus: 4_000, validDays: 3, validHours: 20,
  dailyTier1Coins: 50, dailyTier1Bonus: 1_000, dailyTier2Coins: 90, dailyTier2Bonus: 2_000, contractBonusPct: 0, saweriaSharePct: 25,
  lateFinePerMinute: 10, absentFine: 0, coinValue: 10, violationRate: 100,
};

it("batas koinnya sama dengan rumus gaji", () => {
  const { base } = describeRules(rules);
  expect(base.slice(0, 4)).toEqual([
    { when: "Di bawah 100 koin", pay: "Rp2,5 per koin" },
    { when: "100-199 koin", pay: "Rp10.000" },
    { when: "200-299 koin", pay: "Rp20.000" },
    { when: "300-599 koin", pay: "Rp30.000" },
  ]);
  expect([199, 200, 299, 300, 599, 600].map((coins) => schemeBase(coins, rules))).toEqual([10_000, 20_000, 20_000, 30_000, 30_000, 35_000]);
});

it("tingkat yang kosong disembunyikan dan nol ditulis tidak dipakai", () => {
  expect(describeRules({ ...rules, baseTier1Coins: 100 }).base.map((l) => l.when)).not.toContain("100-99 koin");
  expect(describeRules(rules).deduction[1]?.pay).toBe("Tidak dipakai");
  expect(describeRules(rules).bonus.at(-1)?.pay).toBe("Tidak dipakai");
});
