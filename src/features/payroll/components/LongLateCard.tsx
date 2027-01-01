import Link from "next/link";
import { Card } from "@/components/Card";
import { Fold } from "@/components/Fold";
import { NUMBER_CELL } from "@/components/styles";
import type { LongLate } from "@/domain/payroll";
import { formatDay, formatMinutesOrDash, formatNumber, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";

/** Hari yang dendanya besar, untuk dicek jadwalnya sebelum gaji dibayar. */
export function LongLateCard({ lates }: { lates: LongLate[] }) {
  if (lates.length === 0) return null;
  const total = lates.reduce((sum, l) => sum + l.fine, 0);
  return (
    <Card>
      <Fold title={`Telat lebih dari 1 jam (${lates.length})`} note={`denda ${formatRupiah(total)}`}>
        <p className="pb-2 text-[13px] text-muted">Kalau hostnya tukar shift, buka tanggalnya lalu ganti jadwalnya. Dendanya ikut berubah.</p>
        <div className="overflow-x-auto">
          <table className="w-full tabular-nums">
            <thead className="border-b border-line text-xs text-muted">
              <tr>
                <th className="px-1 py-2 text-left sm:px-2">Host</th>
                <th className="px-1 py-2 text-left sm:px-2">Tanggal</th>
                <th className={NUMBER_CELL}>Jadwal</th>
                <th className={NUMBER_CELL}>Masuk</th>
                <th className={`${NUMBER_CELL} max-sm:hidden`}>Telat</th>
                <th className={NUMBER_CELL}>Denda</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lates.map(({ session, host, lateMin, fine }) => (
                <tr key={session.id}>
                  <td className="px-1 py-2 font-semibold sm:px-2">{host.name}</td>
                  <td className="px-1 py-2 whitespace-nowrap sm:px-2">
                    <Link href={hrefWith(ROUTES.sessions, { date: session.date })} className="text-accent hover:underline">
                      {formatDay(session.date)}
                    </Link>
                  </td>
                  <td className={NUMBER_CELL}>{formatMinutesOrDash(session.scheduleMin)}</td>
                  <td className={NUMBER_CELL}>{formatMinutesOrDash(session.checkInMin)}</td>
                  <td className={`${NUMBER_CELL} max-sm:hidden`}>{formatNumber(lateMin)} mnt</td>
                  <td className={`${NUMBER_CELL} font-bold`}>{formatRupiah(fine)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Fold>
    </Card>
  );
}
