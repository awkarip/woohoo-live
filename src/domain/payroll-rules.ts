/** Aturan gaji yang diisi owner. Angkanya rahasia agensi, jadi tidak boleh ditulis di kode. */
import type { Checked } from "./finance-input";
import { parseDecimal, parseWhole } from "./parse-input";
import { fail } from "./parse-result";

type FieldKind = "whole" | "decimal";

const GROUPS = [
  {
    key: "base",
    title: "Gaji pokok dari koin sebulan",
    fields: [
      { key: "baseMinCoins", label: "Batas koin minimal", kind: "whole" },
      { key: "basePerCoin", label: "Di bawah batas: Rp per koin", kind: "decimal" },
      { key: "baseTier1Coins", label: "Tingkat 1: koin di bawah", kind: "whole" },
      { key: "baseTier1Pay", label: "Tingkat 1: gaji (Rp)", kind: "whole" },
      { key: "baseTier2Coins", label: "Tingkat 2: koin di bawah", kind: "whole" },
      { key: "baseTier2Pay", label: "Tingkat 2: gaji (Rp)", kind: "whole" },
      { key: "baseTier3Pay", label: "Tingkat 3: gaji (Rp)", kind: "whole" },
      { key: "baseStepPay", label: "Tambahan tiap kelipatan batas tingkat 2 (Rp)", kind: "whole" },
      { key: "trainingPay", label: "Bayaran seluruh masa training (Rp)", kind: "whole" },
    ],
  },
  {
    key: "bonus",
    title: "Bonus",
    fields: [
      { key: "validDayBonus", label: "Bonus valid day (Rp)", kind: "whole" },
      { key: "validDays", label: "Valid day: minimal hari hadir", kind: "whole" },
      { key: "validHours", label: "Atau minimal jam live", kind: "whole" },
      { key: "dailyTier1Coins", label: "Bonus harian 1: koin di atas", kind: "whole" },
      { key: "dailyTier1Bonus", label: "Bonus harian 1 (Rp)", kind: "whole" },
      { key: "dailyTier2Coins", label: "Bonus harian 2: koin mulai", kind: "whole" },
      { key: "dailyTier2Bonus", label: "Bonus harian 2 (Rp)", kind: "whole" },
      { key: "contractBonusPct", label: "Bonus kontrak (% nilai koin)", kind: "decimal" },
      { key: "saweriaSharePct", label: "Bagian host dari Saweria (%)", kind: "decimal" },
    ],
  },
  {
    key: "deduction",
    title: "Potongan",
    fields: [
      { key: "lateFinePerMinute", label: "Terlambat per menit (Rp)", kind: "whole" },
      { key: "absentFine", label: "Tanpa keterangan per hari (Rp)", kind: "whole" },
      { key: "coinValue", label: "Nilai 1 koin (Rp)", kind: "decimal" },
      { key: "violationRate", label: "Kurs untuk hitung pelanggaran", kind: "whole" },
    ],
  },
] as const satisfies readonly { key: string; title: string; fields: readonly { key: string; label: string; kind: FieldKind }[] }[];

export const RULE_GROUPS = GROUPS;
export type RuleGroup = (typeof GROUPS)[number]["key"];
export const RULE_FIELDS = GROUPS.flatMap((group) => [...group.fields]);
export type RuleKey = (typeof RULE_FIELDS)[number]["key"];
export type PayrollRules = Record<RuleKey, number>;

const MAX_VALUE = 1e9;

export function parsePayrollRules(form: Record<RuleKey, string>): Checked<PayrollRules> {
  const rules = {} as PayrollRules;
  for (const { key, label, kind } of RULE_FIELDS) {
    const parsed = kind === "whole" ? parseWhole(form[key]) : parseDecimal(form[key]);
    if (!parsed.ok) return fail(`${label}: tulis angka, contoh ${kind === "whole" ? "250.000" : "12,5"}.`);
    if (parsed.value === null) return fail(`${label}: masih kosong. Isi 0 kalau tidak dipakai.`);
    if (parsed.value > MAX_VALUE) return fail(`${label}: terlalu besar.`);
    rules[key] = parsed.value;
  }
  if (rules.contractBonusPct > 100 || rules.saweriaSharePct > 100) return fail("Persen paling besar 100.");
  if (!(rules.baseMinCoins <= rules.baseTier1Coins && rules.baseTier1Coins <= rules.baseTier2Coins)) {
    return fail("Batas koin gaji pokok harus urut dari kecil ke besar.");
  }
  if (rules.baseTier2Coins === 0) return fail("Batas koin tingkat 2 harus lebih dari 0.");
  if (rules.dailyTier1Coins > rules.dailyTier2Coins) return fail("Batas bonus harian 2 harus lebih besar dari bonus harian 1.");
  if (rules.validDays === 0 || rules.validHours === 0) return fail("Syarat valid day harus lebih dari 0.");
  return { ok: true, value: rules };
}
