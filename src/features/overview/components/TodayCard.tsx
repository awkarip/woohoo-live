import Link from "next/link";
import { formatDay, formatLabel, formatNumber, formatWeekday } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import type { TodayData } from "../lib/load-today";

const NAME_LIMIT = 3;
const listNames = (names: string[]) => `${names.slice(0, NAME_LIMIT).join(", ")}${names.length > NAME_LIMIT ? `, +${names.length - NAME_LIMIT} lagi` : ""}`;

/** Keadaan hari ini. */
export function TodayCard({ today: { date, board, usesMachine, coins, liveCount } }: { today: TodayData }) {
  const { scheduled, present, late, waiting, later, away } = board;
  const hasAttendance = scheduled > 0 || present.length > 0 || away.length > 0;
  const isEmpty = !hasAttendance && coins === 0;
  const items = [
    ...(hasAttendance
      ? [
          { title: "Dijadwalkan", value: scheduled, note: later.length > 0 ? `${later.length} belum jamnya` : "" },
          { title: "Sudah masuk", value: present.length, note: listNames(present) },
          { title: "Telat", value: late.length, note: listNames(late.map((l) => `${l.name} ${l.lateMin} mnt`)) },
          { title: "Belum scan", value: waiting.length, note: usesMachine ? listNames(waiting) : "Mesin absen belum tersambung" },
          { title: "Tidak masuk", value: away.length, note: listNames(away.map((a) => `${a.name} (${formatLabel(a.mark)})`)) },
        ]
      : []),
    { title: "Koin masuk", value: coins, note: liveCount > 0 ? `dari ${liveCount} live` : "Belum ada live yang diisi" },
  ];
  return (
    <section aria-labelledby="today" className="rounded-xl border border-line bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="today" className="text-[15px] font-bold">
          Hari ini <span className="text-[13px] font-normal text-muted">{`${formatWeekday(date)}, ${formatDay(date)}`}</span>
        </h2>
        <Link href={hrefWith(hasAttendance ? ROUTES.attendance : ROUTES.attendanceSchedule, { date })} className="font-semibold text-accent">
          {hasAttendance ? "Buka Absensi" : "Isi jadwal"}
        </Link>
      </div>
      {isEmpty ? (
        <p className="mt-3 text-muted">Belum ada jadwal dan live hari ini. Isi jadwalnya dulu, supaya yang telat dan belum scan muncul di sini.</p>
      ) : (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {items.map(({ title, value, note }) => (
            <div key={title} className="min-w-0">
              <dt className="text-xs text-muted">{title}</dt>
              <dd className={`text-lg leading-snug font-bold tabular-nums ${value === 0 ? "text-muted" : ""}`}>{formatNumber(value)}</dd>
              {note && <dd className="text-xs text-muted">{note}</dd>}
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
