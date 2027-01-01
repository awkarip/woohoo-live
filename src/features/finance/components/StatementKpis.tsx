import { KpiGrid, type Kpi } from "@/components/KpiGrid";
import type { Amounts } from "@/domain/income-statement";
import { totalBalance } from "@/domain/wallet";
import { describeChange, formatPeriod } from "@/lib/compare";
import { formatPercent, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import type { SummaryData } from "../lib/load-summary";
import { periodParams } from "@/lib/period-links";

interface StatementKpisProps {
  data: SummaryData;
  /** Kartu saldo hanya di Ringkasan. */
  withBalance?: boolean;
}

/** Angka kunci laba rugi. Di Ringkasan tiap kartunya membuka laporannya. */
export function StatementKpis({ data, withBalance = false }: StatementKpisProps) {
  const { statement: s, period, comparison, start, end } = data;
  const than = formatPeriod(comparison);
  const note = (value: Amounts) => describeChange(value.current, value.previous, than);
  const ofIncome = (value: number) => (s.netIncome.current === 0 ? "" : `${formatPercent((value / s.netIncome.current) * 100)} dari pendapatan. `);
  const href = (path: string, more = {}) => hrefWith(path, { ...periodParams(period), ...more });
  const cards: Kpi[] = [
    { title: "Pendapatan bersih", value: formatRupiah(s.netIncome.current), note: note(s.netIncome), href: href(ROUTES.financeIncome) },
    { title: "Gaji dan komisi", value: formatRupiah(s.salaryTotal.current), note: ofIncome(s.salaryTotal.current) || note(s.salaryTotal), href: href(ROUTES.financeExpense) },
    { title: "Biaya operasional", value: formatRupiah(s.officeTotal.current), note: ofIncome(s.officeTotal.current) || note(s.officeTotal), href: href(ROUTES.financeExpense) },
    { title: s.profit.current < 0 ? "Rugi bersih" : "Laba bersih", value: formatRupiah(s.profit.current), note: ofIncome(s.profit.current) || note(s.profit), href: withBalance ? href(ROUTES.financeProfit) : undefined },
  ];
  if (withBalance) cards.push({ title: "Saldo akhir", value: end.size === 0 ? "Belum ada" : formatRupiah(totalBalance(end)), note: start.size === 0 ? "Saldo awal belum diisi" : `Saldo awal ${formatRupiah(totalBalance(start))}` });
  return <KpiGrid cards={cards} />;
}
