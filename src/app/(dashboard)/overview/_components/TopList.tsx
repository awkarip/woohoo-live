import Link from "next/link";
import { Card } from "@/components/Card";
import type { RecapRow } from "@/domain/recap";
import { formatNumber } from "@/lib/format";

const LIMIT = 6;

interface TopListProps {
  title: string;
  href: string;
  rows: RecapRow[];
  label: (key: string) => string;
}

export function TopList({ title, href, rows, label }: TopListProps) {
  const top = rows
    .filter((row) => row.coins > 0)
    .sort((a, b) => b.coins - a.coins)
    .slice(0, LIMIT);
  const max = top[0]?.coins ?? 1;
  const seeAll = (
    <Link href={href} className="font-semibold text-accent">
      Lihat semua
    </Link>
  );

  return (
    <Card title={title} subtitle="Koin terbanyak" action={seeAll}>
      {top.length === 0 && <p className="py-4 text-center text-muted">Belum ada koin.</p>}
      <ol className="space-y-2.5">
        {top.map((row) => (
          <li key={row.key} className="grid grid-cols-[100px_1fr_64px] items-center gap-3">
            <span className="truncate" title={label(row.key)}>
              {label(row.key)}
            </span>
            <span
              aria-hidden
              className="h-2 min-w-0.5 rounded-r bg-accent"
              style={{ width: `${(row.coins / max) * 100}%` }}
            />
            <span className="text-right tabular-nums">{formatNumber(row.coins)}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
