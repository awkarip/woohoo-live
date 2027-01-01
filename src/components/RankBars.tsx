import Link from "next/link";
import { shortChange } from "@/lib/compare";
import { formatPercent, formatRupiah } from "@/lib/format";

export interface RankRow {
  key: string;
  name: string;
  current: number;
  previous: number;
  href?: string;
  isActive?: boolean;
}

interface RankBarsProps {
  rows: RankRow[];
  /** Untuk menghitung persen. Kosongkan kalau pengguna tidak boleh tahu totalnya. */
  total?: number;
}

/** Tanpa data pembanding, garis dan persennya tidak ada gunanya. */
export const hasPrevious = (rows: { previous: number }[]): boolean => rows.some((row) => row.previous > 0);

const share = (part: number): string => (part > 0 && part < 0.005 ? "<1%" : formatPercent(Math.round(part * 100)));

/** Jumlah terbesar di atas. Garis tegak menandai jumlah di masa pembanding. */
export function RankBars({ rows, total }: RankBarsProps) {
  const max = Math.max(1, ...rows.flatMap((row) => [row.current, row.previous]));
  const scale = { max, total, isCompared: hasPrevious(rows) };
  return (
    <ul className="space-y-1">
      {rows.map((row) => (
        <li key={row.key || "rest"}>
          {row.href ? (
            <Link
              href={row.href}
              scroll={false}
              aria-current={row.isActive ? "true" : undefined}
              className={`-mx-2 block rounded-lg px-2 py-1.5 ${row.isActive ? "bg-accent-soft" : "hover:bg-page"}`}
            >
              <RankLine row={row} {...scale} />
            </Link>
          ) : (
            <div className="py-1.5">
              <RankLine row={row} {...scale} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function RankLine({ row, max, total, isCompared }: { row: RankRow; max: number; total?: number; isCompared: boolean }) {
  const width = (value: number) => `${(value / max) * 100}%`;
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-medium">{row.name}</span>
        <span className="whitespace-nowrap tabular-nums">
          <b>{formatRupiah(row.current)}</b>
          {total ? <span className="ml-1.5 text-xs text-muted">{share(row.current / total)}</span> : null}
        </span>
      </span>
      <span className="mt-1 flex items-center gap-3">
        <span aria-hidden className="relative h-1.5 flex-1 rounded-full bg-fill" title={isCompared ? `Sebelumnya ${formatRupiah(row.previous)}` : undefined}>
          <span className="absolute inset-y-0 left-0 min-w-1.5 rounded-full bg-series-1" style={{ width: width(row.current) }} />
          {row.previous > 0 && <span className="absolute -inset-y-0.5 w-0.5 bg-ink ring-1 ring-card" style={{ left: `calc(${width(row.previous)} - 2px)` }} />}
        </span>
        {isCompared && <span className="w-12 text-right text-xs text-muted tabular-nums">{shortChange(row.current, row.previous)}</span>}
      </span>
    </>
  );
}
