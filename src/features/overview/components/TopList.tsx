import Link from "next/link";
import { Card } from "@/components/Card";
import { hasPrevious } from "@/components/RankBars";
import { SegmentedLinks, type Segment } from "@/components/SegmentedLinks";
import type { TopRow } from "@/domain/overview";
import { smoothPath } from "@/lib/chart-geometry";
import { shortChange } from "@/lib/compare";
import { formatNumber } from "@/lib/format";

interface TopListProps {
  rows: TopRow[];
  label: (key: string) => string;
  /** Gerak koinnya, satu angka per hari, minggu, atau bulan. */
  movesOf: (key: string) => number[];
  tabs: Segment[];
  activeTab: string;
  /** Masa pembanding, contoh `1-10 Nov`. */
  period: string;
  href: string;
}

export function TopList({ rows, label, movesOf, tabs, activeTab, period, href }: TopListProps) {
  const isCompared = hasPrevious(rows);
  return (
    <Card title="Koin terbanyak" subtitle={isCompared ? `Persen dibanding ${period}` : "Terbanyak di atas"} action={<SegmentedLinks label="Urutkan per" items={tabs} active={activeTab} />}>
      {rows.length === 0 && <p className="py-4 text-center text-muted">Belum ada koin.</p>}
      <ol className="divide-y divide-line">
        {rows.map((row, i) => (
          <li key={row.key} className="flex items-center gap-2.5 py-2 tabular-nums">
            <span className="w-3.5 text-xs text-muted">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate font-medium" title={label(row.key)}>
              {label(row.key)}
            </span>
            <Sparkline values={movesOf(row.key)} />
            <b className="w-16 text-right">{formatNumber(row.coins)}</b>
            {isCompared && <span className="w-12 text-right text-xs text-muted">{shortChange(row.coins, row.previous)}</span>}
          </li>
        ))}
      </ol>
      <Link href={href} className="mt-3 inline-block font-semibold text-accent">
        Lihat semua
      </Link>
    </Card>
  );
}

/** Terlalu pendek kalau datanya kurang dari tiga. */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 3) return null;
  const max = Math.max(1, ...values);
  const points = values.map((value, i) => [(i / (values.length - 1)) * 72, 20 - (value / max) * 18] as const);
  return (
    <svg aria-hidden viewBox="0 0 72 22" className="h-[22px] w-[72px]">
      <path d={smoothPath(points)} fill="none" stroke="var(--color-series-1)" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
