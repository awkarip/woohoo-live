import { KpiGrid } from "@/components/KpiGrid";
import { netCash, sumCash } from "@/domain/finance";
import { splitPayouts } from "@/domain/payout";
import type { CashTransaction } from "@/domain/types";
import { describeChange } from "@/lib/compare";
import { formatPercent, formatRupiah, PAYOUT_LABELS } from "@/lib/format";

interface CashSummaryProps {
  /** Uang masuk dirinci menurut asalnya. */
  type: "all" | "income";
  cash: CashTransaction[];
  previous: CashTransaction[];
  /** Masa pembanding, contoh `1-10 Nov`. */
  period: string;
}

interface Item {
  title: string;
  value: number;
  note: string;
}

function incomeItems(cash: CashTransaction[], previous: CashTransaction[], period: string): Item[] {
  const total = sumCash(cash, "income");
  const { gifts, sosbuzz, commissions } = splitPayouts(cash);
  const [coins, buzz, agency] = [gifts, sosbuzz, commissions].map((list) => sumCash(list, "income"));
  const part = (title: string, value = 0): Item => ({ title, value, note: total > 0 ? `${formatPercent(Math.round((value / total) * 100))} dari total` : "Belum ada" });
  return [
    { title: "Total masuk", value: total, note: describeChange(total, sumCash(previous, "income"), period) },
    part(PAYOUT_LABELS.gift, coins),
    part(PAYOUT_LABELS.sosbuzz, buzz),
    part(PAYOUT_LABELS.commission, agency),
    part("Lainnya", total - (coins ?? 0) - (buzz ?? 0) - (agency ?? 0)),
  ];
}

function flowItems(cash: CashTransaction[], previous: CashTransaction[], period: string): Item[] {
  const income = sumCash(cash, "income");
  const expense = sumCash(cash, "expense");
  return [
    { title: "Masuk", value: income, note: describeChange(income, sumCash(previous, "income"), period) },
    { title: "Keluar", value: expense, note: describeChange(expense, sumCash(previous, "expense"), period) },
    { title: "Selisih", value: netCash(cash), note: "Masuk dikurangi keluar" },
  ];
}

/** Hanya untuk owner. */
export function CashSummary({ type, cash, previous, period }: CashSummaryProps) {
  const items = (type === "income" ? incomeItems : flowItems)(cash, previous, period);
  return <KpiGrid cards={items.map((item) => ({ ...item, value: formatRupiah(item.value) }))} />;
}
