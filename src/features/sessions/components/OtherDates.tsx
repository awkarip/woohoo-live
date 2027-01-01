import Link from "next/link";
import { loadSessionSyncs } from "@/data/load-session-syncs";
import type { Viewer } from "@/data/viewer";
import { daysInMonth, monthOf } from "@/domain/calendar";
import { formatDay } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";

/** Koreksi absensi biasanya untuk hari yang sudah lewat, jadi tanggal lain di bulan ini ikut diperiksa. */
export async function OtherDates({ viewer, date }: { viewer: Viewer; date: string }) {
  const month = monthOf(date);
  const found = await loadSessionSyncs(viewer, `${month}-01`, `${month}-${daysInMonth(month)}`);
  const dates = [...Map.groupBy(found, (f) => f.session.date)].filter(([day]) => day !== date).toSorted(([a], [b]) => a.localeCompare(b));
  if (dates.length === 0) return null;
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 rounded-xl border border-warn-line bg-warn-soft px-4 py-2.5 text-warn">
      <span>Tanggal lain yang beda sama Absensi:</span>
      {dates.map(([day, items]) => (
        <Link key={day} href={hrefWith(ROUTES.sessions, { date: day })} className="font-semibold underline">
          {formatDay(day)} ({items.length})
        </Link>
      ))}
    </p>
  );
}
