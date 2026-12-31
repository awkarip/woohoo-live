import Link from "next/link";
import { Card } from "@/components/Card";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import type { Overview } from "@/domain/overview";
import { formatDay } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import { TrendChart, type Series } from "./TrendChart";

type ChartKind = "coins" | "money";

interface TrendCardProps {
  overview: Overview;
  chart: ChartKind;
  showFinance: boolean;
  month: string;
  hrefFor: (chart: ChartKind) => string;
}

function buildSeries({ trend }: Overview, chart: ChartKind, showFinance: boolean): Series[] {
  if (chart === "coins") return [{ name: "Koin", color: "var(--color-accent)", values: trend.map((p) => p.coins) }];
  const revenue = { name: "Perkiraan omzet", color: "var(--color-accent)", values: trend.map((p) => p.revenue ?? 0) };
  // Officer tidak melihat total pengeluaran, karena totalnya tidak lengkap tanpa gaji.
  if (!showFinance) return [revenue];
  return [revenue, { name: "Kas keluar", color: "var(--color-series-2)", values: trend.map((p) => p.expense) }];
}

export function TrendCard({ overview, chart, showFinance, month, hrefFor }: TrendCardProps) {
  const missingRate = chart === "money" && overview.revenue === null;
  const picker = (
    <SegmentedLinks
      label="Isi grafik"
      active={chart}
      items={[
        { value: "coins", label: "Koin", href: hrefFor("coins") },
        { value: "money", label: showFinance ? "Omzet dan kas keluar" : "Omzet", href: hrefFor("money") },
      ]}
    />
  );

  return (
    <Card
      title="Tren harian"
      subtitle={`${formatDay(overview.from)} sampai ${formatDay(overview.to)}`}
      action={picker}
    >
      {missingRate ? (
        <p className="py-8 text-center text-muted">Kurs bulan ini belum diisi, jadi omzet belum bisa dihitung.</p>
      ) : (
        <TrendChart
          dates={overview.trend.map((p) => p.date)}
          series={buildSeries(overview, chart, showFinance)}
          unit={chart === "coins" ? "coins" : "rupiah"}
        />
      )}
      <Link href={hrefWith(ROUTES.recap, { view: "day", month })} className="mt-3 inline-block font-semibold text-accent">
        Lihat tabel harian
      </Link>
    </Card>
  );
}
