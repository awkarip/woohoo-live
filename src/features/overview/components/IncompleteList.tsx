import Link from "next/link";
import { Card } from "@/components/Card";
import type { Overview } from "@/domain/overview";
import { formatDay } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";

const LIMIT = 6;

interface IncompleteListProps {
  items: Overview["incomplete"];
  hostName: (id: string) => string;
}

export function IncompleteList({ items, hostName }: IncompleteListProps) {
  return (
    <div id="incomplete" className="scroll-mt-5">
      <Card title={`Perlu dilengkapi (${items.length})`}>
        <ul className="divide-y divide-line">
          {items.slice(0, LIMIT).map(({ session, reason }) => (
            <li key={session.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
              <span className="w-14 text-muted">{formatDay(session.date)}</span>
              <b className="w-24">{hostName(session.hostId)}</b>
              <span className="flex-1">{reason}</span>
              <Link href={hrefWith(ROUTES.sessions, { date: session.date })} className="font-semibold text-accent">
                Buka tanggal ini
              </Link>
            </li>
          ))}
        </ul>
        {items.length > LIMIT && <p className="mt-2 text-muted">Menampilkan {LIMIT} data terbaru.</p>}
      </Card>
    </div>
  );
}
