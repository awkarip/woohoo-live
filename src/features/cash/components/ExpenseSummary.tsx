import { KpiGrid } from "@/components/KpiGrid";
import { EXPENSE_GROUPS, expenseGroup } from "@/domain/expense";
import { sumCash } from "@/domain/finance";
import type { CashCategory, CashTransaction } from "@/domain/types";
import { describeChange } from "@/lib/compare";
import { formatRupiah } from "@/lib/format";
import { GROUP_LABELS } from "../lib/cash-view";

const NOTES = { office: "Operasional sehari-hari", salary: "Gaji dan biaya khusus owner", outside: "Ambil owner, kasbon, bayar utang" };

interface ExpenseSummaryProps {
  cash: CashTransaction[];
  previous: CashTransaction[];
  categories: CashCategory[];
  period: string;
}

/** Uang keluar dipisah menurut kelompoknya. Hanya untuk owner. */
export function ExpenseSummary({ cash, previous, categories, period }: ExpenseSummaryProps) {
  const groupOf = new Map(categories.map((c) => [c.id, expenseGroup(c)]));
  const total = sumCash(cash, "expense");
  return (
    <KpiGrid
      cards={[
        { title: "Total keluar", value: formatRupiah(total), note: describeChange(total, sumCash(previous, "expense"), period) },
        ...EXPENSE_GROUPS.map((group) => ({ title: GROUP_LABELS[group], value: formatRupiah(sumCash(cash.filter((t) => groupOf.get(t.categoryId) === group), "expense")), note: NOTES[group] })),
      ]}
    />
  );
}
