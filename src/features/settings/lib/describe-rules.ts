import type { PayrollRules, RuleGroup } from "@/domain/payroll-rules";
import { formatNumber, formatPercent, formatRupiah } from "@/lib/format";

export interface RuleLine {
  when: string;
  pay: string;
}

const OFF = "Tidak dipakai";
const rupiah = (value: number) => (value === 0 ? OFF : formatRupiah(value));
const percent = (value: number) => (value === 0 ? OFF : formatPercent(value));
const decimal = (value: number) => `Rp${value.toLocaleString("id-ID", { maximumFractionDigits: 2 })}`;
/** Batas atas tidak ikut, jadi ditulis satu koin di bawahnya. */
const range = (from: number, below: number) => `${formatNumber(from)}-${formatNumber(below - 1)} koin`;

/** Aturan gaji dalam kalimat, sama dengan cara `schemeBase` dan `computePayslip` memakainya. */
export function describeRules(r: PayrollRules): Record<RuleGroup, RuleLine[]> {
  const step = r.baseTier2Coins;
  const isBetween = (from: number, below: number) => below > from;
  return {
    base: [
      ...(r.baseMinCoins > 0 ? [{ when: `Di bawah ${formatNumber(r.baseMinCoins)} koin`, pay: `${decimal(r.basePerCoin)} per koin` }] : []),
      ...(isBetween(r.baseMinCoins, r.baseTier1Coins) ? [{ when: range(r.baseMinCoins, r.baseTier1Coins), pay: formatRupiah(r.baseTier1Pay) }] : []),
      ...(isBetween(r.baseTier1Coins, step) ? [{ when: range(r.baseTier1Coins, step), pay: formatRupiah(r.baseTier2Pay) }] : []),
      { when: range(step, step * 2), pay: formatRupiah(r.baseTier3Pay) },
      { when: `Tiap tambahan ${formatNumber(step)} koin`, pay: `+${formatRupiah(r.baseStepPay)}` },
      { when: "Host training, sekali untuk seluruh masa training", pay: formatRupiah(r.trainingPay) },
    ],
    bonus: [
      { when: `Valid day: hadir ${formatNumber(r.validDays)} hari atau live ${formatNumber(r.validHours)} jam`, pay: rupiah(r.validDayBonus) },
      { when: `Sehari lebih dari ${formatNumber(r.dailyTier1Coins)} koin`, pay: rupiah(r.dailyTier1Bonus) },
      { when: `Sehari ${formatNumber(r.dailyTier2Coins)} koin atau lebih`, pay: rupiah(r.dailyTier2Bonus) },
      { when: "Bagian host dari Saweria", pay: percent(r.saweriaSharePct) },
      { when: "Bonus host kontrak, dari nilai koin", pay: percent(r.contractBonusPct) },
    ],
    deduction: [
      { when: "Telat, per menit", pay: rupiah(r.lateFinePerMinute) },
      { when: "Tanpa keterangan, per hari", pay: rupiah(r.absentFine) },
      { when: "Nilai 1 koin", pay: decimal(r.coinValue) },
      { when: "Kurs USD untuk potongan pelanggaran", pay: formatRupiah(r.violationRate) },
    ],
  };
}
