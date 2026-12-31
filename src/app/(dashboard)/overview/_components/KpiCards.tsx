import type { Overview } from "@/domain/overview";
import { formatNumber, formatRupiah } from "@/lib/format";

interface Kpi {
  title: string;
  value: string;
  note: string;
}

const rupiahOr = (value: number | null, fallback: string) => (value === null ? fallback : formatRupiah(value));

function ownerCards(overview: Overview): Kpi[] {
  return [
    {
      title: "Total koin",
      value: formatNumber(overview.totals.coins),
      note: overview.revenue === null ? "Kurs belum diisi" : `Omzet ${formatRupiah(overview.revenue)}`,
    },
    {
      title: "Kas masuk",
      value: formatRupiah(overview.income),
      note: `Saldo awal bulan ${rupiahOr(overview.openingBalance, "belum diisi")}`,
    },
    { title: "Kas keluar", value: formatRupiah(overview.expense), note: "Termasuk gaji jika sudah dicatat" },
    {
      title: "Selisih kas",
      value: formatRupiah(overview.income - overview.expense),
      note: `Saldo akhir bulan ${rupiahOr(overview.closingBalance, "belum ada")}`,
    },
  ];
}

function officerCards(overview: Overview, rate: number | null): Kpi[] {
  return [
    {
      title: "Total koin",
      value: formatNumber(overview.totals.coins),
      note: `${formatNumber(overview.totals.present)} live`,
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
  rate: number | null;
  showFinance: boolean;
}

export function KpiCards({ overview, rate, showFinance }: KpiCardsProps) {
  const cards = showFinance ? ownerCards(overview) : officerCards(overview, rate);
  return (
    <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">
      {cards.map((card) => (
        <div key={card.title} className="min-w-0 rounded-xl border border-line bg-card p-4">
          <dt className="text-[13px] text-muted">{card.title}</dt>
          <dd className="my-1 text-base font-bold sm:text-[22px]">{card.value}</dd>
          <dd className="text-[12.5px] text-muted">{card.note}</dd>
        </div>
      ))}
    </dl>
  );
}
