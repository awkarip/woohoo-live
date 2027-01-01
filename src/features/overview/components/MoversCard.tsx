import Link from "next/link";
import { Card } from "@/components/Card";
import type { hostMovers, TopRow } from "@/domain/overview";
import { shortChange } from "@/lib/compare";
import { formatNumber } from "@/lib/format";

interface MoversCardProps {
  movers: ReturnType<typeof hostMovers>;
  hostName: (id: string) => string;
  /** Masa pembanding, contoh `1-10 Nov`. */
  period: string;
  /** Saran kalau belum ada pembandingnya. null kalau sudah memakai 7 hari. */
  weekHref: string | null;
}

/** Host yang koinnya paling naik dan paling turun. */
export function MoversCard({ movers, hostName, period, weekHref }: MoversCardProps) {
  return (
    <Card title="Host naik dan turun" subtitle={movers ? `Koin dibanding ${period}` : undefined}>
      {movers ? (
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <MoverList title="Naik" rows={movers.up} hostName={hostName} />
          <MoverList title="Turun" rows={movers.down} hostName={hostName} />
        </div>
      ) : (
        <p className="text-muted">
          Belum ada data live di {period} untuk dibandingkan.{" "}
          {weekHref && (
            <Link href={weekHref} scroll={false} className="font-semibold text-accent">
              Coba 7 hari
            </Link>
          )}
        </p>
      )}
    </Card>
  );
}

function MoverList({ title, rows, hostName }: { title: string; rows: TopRow[]; hostName: (id: string) => string }) {
  return (
    <div className="min-w-0">
      <h3 className="text-xs font-semibold text-muted">{title}</h3>
      {rows.length === 0 && <p className="py-2 text-muted">Tidak ada.</p>}
      <ul className="divide-y divide-line">
        {rows.map(({ key, coins, previous }) => (
          <li key={key} className="flex items-baseline gap-2.5 py-2 tabular-nums">
            <span className="min-w-0 flex-1 truncate font-medium">{hostName(key)}</span>
            <span className="text-xs text-muted">
              {formatNumber(previous)} → {formatNumber(coins)}
            </span>
            <b className={`w-14 text-right ${coins > previous ? "text-good" : "text-danger"}`}>{shortChange(coins, previous)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
