import Link from "next/link";
import { Card } from "@/components/Card";
import { Icon } from "@/components/Icon";
import { Tag } from "@/components/Tag";
import type { OwnDay } from "@/data/own-schedule-source";
import { shiftDate } from "@/domain/calendar";
import { formatDay, formatMinutes, formatWeekdayLong } from "@/lib/format";
import { hrefWith } from "@/lib/search-params";

interface OwnScheduleProps {
  today: string;
  /** Senin sampai Minggu. */
  week: string[];
  days: OwnDay[];
  path: string;
  /** Tombol di bawah jadwal hari ini. */
  children?: React.ReactNode;
}

const ARROW = "grid size-10 place-items-center rounded-lg border border-line bg-card hover:border-muted";

function describe(day: OwnDay | undefined): string {
  if (!day) return "Belum dijadwalkan";
  if (day.mark) return day.mark.charAt(0) + day.mark.slice(1).toLowerCase();
  return day.plan ? `Masuk ${formatMinutes(day.plan.startMin)}` : "Libur";
}

function DayValue({ day }: { day: OwnDay | undefined }) {
  if (!day) return <span className="text-[13px] text-muted">Belum dijadwalkan</span>;
  if (day.mark) return <Tag value={day.mark} />;
  return day.plan ? <b className="text-base tabular-nums">{formatMinutes(day.plan.startMin)}</b> : <Tag value="LIBUR" />;
}

/** Jadwal satu orang: hari ini paling menonjol, lalu satu minggu per hari. Dipakai halaman host dan karyawan. */
export function OwnSchedule({ today, week, days, path, children }: OwnScheduleProps) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const [monday = today, sunday = today] = [week[0], week.at(-1)];
  const tomorrow = shiftDate(today, 1);
  const isThisWeek = week.includes(today);
  return (
    <>
      <section aria-labelledby="today-schedule" className="rounded-xl border border-line bg-card p-4 sm:p-5">
        <h2 id="today-schedule" className="text-muted">
          Hari ini, {formatWeekdayLong(today)} {formatDay(today)}
        </h2>
        <p className="mt-0.5 text-2xl font-bold tabular-nums">{describe(byDate.get(today))}</p>
        <p className="mt-1 text-muted">
          Besok: <span className="font-semibold text-ink">{describe(byDate.get(tomorrow)).toLowerCase()}</span>
        </p>
        {children && <div className="mt-4">{children}</div>}
      </section>
      <Card
        title={isThisWeek ? "Jadwal minggu ini" : `${formatDay(monday)} sampai ${formatDay(sunday)}`}
        action={
          <span className="flex gap-1.5">
            <Link href={hrefWith(path, { date: shiftDate(monday, -7) })} scroll={false} aria-label="Minggu sebelumnya" className={ARROW}>
              <Icon name="chevron" className="!size-4 rotate-90" />
            </Link>
            <Link href={hrefWith(path, { date: shiftDate(monday, 7) })} scroll={false} aria-label="Minggu berikutnya" className={ARROW}>
              <Icon name="chevron" className="!size-4 -rotate-90" />
            </Link>
          </span>
        }
      >
        <ul className="divide-y divide-line">
          {week.map((date) => (
            <li
              key={date}
              aria-current={date === today ? "date" : undefined}
              className={`flex min-h-11 items-center justify-between gap-3 py-1.5 ${date === today ? "-mx-3 rounded-lg bg-accent-soft px-3" : date < today ? "opacity-60" : ""}`}
            >
              <span>
                <span className={date === today ? "font-bold text-accent" : "font-semibold"}>{formatWeekdayLong(date)}</span>
                <span className="ml-2 text-[13px] text-muted">{formatDay(date)}</span>
              </span>
              <DayValue day={byDate.get(date)} />
            </li>
          ))}
        </ul>
        {!isThisWeek && (
          <Link href={path} scroll={false} className="mt-3 inline-block font-semibold text-accent">
            Kembali ke minggu ini
          </Link>
        )}
      </Card>
    </>
  );
}
