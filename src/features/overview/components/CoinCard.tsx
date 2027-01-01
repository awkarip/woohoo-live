import Link from "next/link";
import { Card } from "@/components/Card";
import { DayChart } from "@/components/DayChart";
import { shiftMonth, monthOf } from "@/domain/calendar";
import type { Overview } from "@/domain/overview";
import { bucketSize } from "@/domain/period";
import { formatPeriod } from "@/lib/compare";
import { formatMonth, formatNumber } from "@/lib/format";
import { BUCKET_NAMES, bucketAxis } from "@/lib/period-links";

interface CoinCardProps {
  overview: Overview;
  href: string;
  hostName: (id: string) => string;
}

export function CoinCard({ overview, href, hostName }: CoinCardProps) {
  const { averageCoins, chart, comparison, period, spans, trend } = overview;
  const size = bucketSize(chart);
  const title = `Koin per ${BUCKET_NAMES[size]}`;
  const averageOf = period.kind === "month" ? formatMonth(shiftMonth(monthOf(period.from), -1)) : formatPeriod(comparison);
  const hint = period.kind === "day" ? `7 hari sampai ${formatPeriod(period)}` : "Sentuh batangnya untuk lihat host teratas.";
  return (
    <Card
      title={title}
      subtitle={averageCoins ? `Garis putus-putus: rata-rata ${averageOf}, ${formatNumber(averageCoins)}` : hint}
      action={
        <Link href={href} className="font-semibold text-accent">
          Lihat tabel
        </Link>
      }
    >
      <DayChart
        kind="bars"
        unit="coins"
        height={255}
        label={title}
        dates={spans.map((s) => s.from)}
        labels={size === "day" ? undefined : spans.map((s, i) => bucketAxis(size, s, i))}
        points={trend.map((p) => ({
          value: p.coins,
          lines: [`${formatNumber(p.coins)} koin`, ...(p.topHostId ? [`Teratas: ${hostName(p.topHostId)}`] : [])],
        }))}
        reference={averageCoins || undefined}
      />
    </Card>
  );
}
