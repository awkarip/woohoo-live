import Link from "next/link";
import { Card } from "@/components/Card";
import { DENSE_NUMBER_CELL } from "@/components/styles";
import { Tag } from "@/components/Tag";
import { scheduleOn } from "@/domain/attendance";
import type { PersonRecap } from "@/domain/attendance-recap";
import { formatDay, formatMinutesOrDash, formatPlan, formatWeekday } from "@/lib/format";
import { CorrectionDialog } from "./CorrectionDialog";
import { RecapCards } from "./RecapCards";

interface PersonMonthProps {
  recap: PersonRecap;
  monthLabel: string;
  backHref: string;
  today: string;
  canEdit: boolean;
}

/** Sebulan penuh untuk satu orang, satu baris per tanggal. */
export function PersonMonth({ recap: { person, days, total }, monthLabel, backHref, today, canEdit }: PersonMonthProps) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-base font-bold">
          {person.name} <span className="font-medium text-muted">{person.division}, {person.pin === null ? "belum ada PIN" : `PIN ${person.pin}`}</span>
        </h2>
        <Link href={backHref} className="inline-flex min-h-9 items-center rounded-lg border border-line px-3 font-semibold hover:border-muted">
          Kembali ke semua orang
        </Link>
      </div>
      <RecapCards total={total} />
      <Card title={`Harian, ${monthLabel}`}>
        <div className="relative overflow-x-auto">
          <table className="w-full text-[13px] tabular-nums">
            <thead className="border-b border-line text-xs text-muted">
              <tr>
                <th className="px-1 py-2 text-left sm:px-2">Tanggal</th>
                <th className={DENSE_NUMBER_CELL}>Jadwal</th>
                <th className={DENSE_NUMBER_CELL}>Masuk</th>
                <th className={DENSE_NUMBER_CELL}>Pulang</th>
                <th className={`${DENSE_NUMBER_CELL} max-sm:hidden`}>Lama</th>
                <th className={`${DENSE_NUMBER_CELL} max-sm:hidden`}>Telat</th>
                <th className={DENSE_NUMBER_CELL}>Status</th>
                {canEdit && (
                  <th className={DENSE_NUMBER_CELL}>
                    <span className="sr-only">Ubah</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {days.filter((d) => d.date <= today).map(({ date, row, status }) => {
                const schedule = scheduleOn(person, date);
                return (
                  <tr key={date}>
                    <td className="px-1 py-1.5 sm:px-2">
                      <b className="font-semibold whitespace-nowrap">
                        {formatWeekday(date)}, {formatDay(date)}
                      </b>
                      {row?.correction && <span className="block text-xs text-warn">Dikoreksi: {row.correction}</span>}
                      {row && row.lateMin > 0 && <span className="block text-xs text-danger sm:hidden">Telat {row.lateMin} menit</span>}
                    </td>
                    <td className={DENSE_NUMBER_CELL}>{schedule ? formatPlan({ ...schedule, endMin: null }) : "-"}</td>
                    <td className={DENSE_NUMBER_CELL}>{formatMinutesOrDash(row?.inMin)}</td>
                    <td className={DENSE_NUMBER_CELL}>{formatMinutesOrDash(row?.outMin)}</td>
                    <td className={`${DENSE_NUMBER_CELL} max-sm:hidden`}>{formatMinutesOrDash(row?.workedMin)}</td>
                    <td className={`${DENSE_NUMBER_CELL} max-sm:hidden ${row?.lateMin ? "font-semibold text-danger" : ""}`}>{row?.lateMin ? `${row.lateMin} menit` : "-"}</td>
                    <td className={DENSE_NUMBER_CELL}>{status ? <Tag value={status} /> : <span className="text-muted">Tidak ada data</span>}</td>
                    {canEdit && (
                      <td className={DENSE_NUMBER_CELL}>
                        <CorrectionDialog person={person} date={date} row={row} />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
