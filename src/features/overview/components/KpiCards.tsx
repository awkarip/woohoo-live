import { KpiGrid, type Kpi } from "@/components/KpiGrid";
import type { Overview } from "@/domain/overview";
import { describeChange, formatPeriod } from "@/lib/compare";
import { formatNumber, formatRupiah } from "@/lib/format";

const rupiahOr = (value: number | null, fallback: string) => (value === null ? fallback : formatRupiah(value));

function ownerCards(overview: Overview): Kpi[] {
  const { comparison } = overview;
  const than = formatPeriod(comparison);
  return [
    { title: "Total koin", value: formatNumber(overview.totals.coins), note: describeChange(overview.totals.coins, comparison.coins, than) },
    { title: "Perkiraan omzet", value: rupiahOr(overview.revenue, "Kurs belum diisi"), note: "Dari USD live, belum tentu sudah cair" },
    { title: "Kas masuk", value: formatRupiah(overview.income), note: describeChange(overview.income, comparison.income, than) },
    { title: "Kas keluar", value: formatRupiah(overview.expense), note: describeChange(overview.expense, comparison.expense, than) },
  ];
}

function managerCards(overview: Overview, rate: number | null): Kpi[] {
  return [
    {
      title: "Total koin",
      value: formatNumber(overview.totals.coins),
      note: describeChange(overview.totals.coins, overview.comparison.coins, formatPeriod(overview.comparison)),
    },
    {
      title: "Perkiraan omzet",
      value: rupiahOr(overview.revenue, "Kurs belum diisi"),
      note: rate === null ? "Total USD x kurs" : `Total USD x kurs ${formatRupiah(rate)}`,
    },
    { title: "Durasi live", value: `${formatNumber(overview.totals.durationMin / 60)} jam`, note: "Semua host" },
  ];
}

interface KpiCardsProps {
  overview: Overview;
  /** null kalau kursnya belum ada, atau periodenya memakai beberapa kurs. */
  rate: number | null;
  showFinance: boolean;
}

export function KpiCards({ overview, rate, showFinance }: KpiCardsProps) {
  const cards = showFinance ? ownerCards(overview) : managerCards(overview, rate);
  return <KpiGrid cards={cards} />;
}
