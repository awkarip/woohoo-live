import Link from "next/link";
import { DateParamInput } from "@/components/DateParamInput";
import { EmptyState } from "@/components/EmptyState";
import { PageBody, PageHeader } from "@/components/PageHeader";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { can } from "@/domain/access";
import { monthOf, shiftDate, todayInJakarta } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import { cellKey, MARK_CODES, OFF_LABEL, weekOf } from "@/domain/schedule";
import { divisionLabel, HOST_DIVISION } from "@/domain/staff";
import { formatDate, formatDay, formatPlan, formatWeekday } from "@/lib/format";
import { pageTitle } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readDate, type RawParams } from "@/lib/search-params";
import { NoStaffNotice } from "./components/NoStaffNotice";
import { ScheduleForm, type ScheduleDay, type SchedulePerson } from "./components/ScheduleForm";

const NAV = "inline-flex min-h-9 items-center rounded-lg border border-line px-3 font-semibold hover:border-muted";

export async function SchedulePage({ params }: { params: RawParams }) {
  const viewer = await getViewer();
  const today = todayInJakarta();
  const date = readDate(params, today);
  const week = weekOf(date);
  const [monday = date, sunday = date] = [week[0], week[6]];
  const months = [...new Set(week.map(monthOf))];
  const [company, hosts, staff, schedules, dayColors, closed] = await Promise.all([
    queries.getCompany(viewer),
    queries.listHosts(viewer),
    queries.listStaff(viewer),
    // Minggu sebelumnya ikut diambil untuk tombol salin.
    queries.listSchedules(viewer, shiftDate(monday, -7), sunday),
    queries.listDayColors(viewer, monday, sunday),
    Promise.all(months.map((month) => queries.isMonthClosed(viewer, month))),
  ]);

  const saved: Record<string, string> = {};
  const previous: Record<string, string> = {};
  for (const { personId, date: day, plan, mark } of schedules) {
    const text = plan ? formatPlan({ ...plan, endMin: null }) : mark ? "" : OFF_LABEL;
    if (day >= monday) saved[cellKey(personId, day)] = mark ? MARK_CODES[mark] : text;
    // Cuti atau sakit minggu lalu tidak ikut disalin, hanya jamnya.
    else previous[cellKey(personId, shiftDate(day, 7))] = text;
  }
  const scheduled = new Set(schedules.filter((s) => s.date >= monday).map((s) => s.personId));
  const days = week.map((day): ScheduleDay => ({
    date: day,
    label: formatWeekday(day),
    // Contoh "28-Des-26".
    day: `${formatDay(day).replace(" ", "-")}-${day.slice(2, 4)}`,
    isToday: day === today,
    color: dayColors.find((d) => d.date === day)?.color ?? null,
    isLocked: closed[months.indexOf(monthOf(day))] ?? false,
  }));
  const everyone = [
    ...hosts.map((h) => ({ kind: "host" as const, personId: h.id, name: h.name, status: h.status, division: HOST_DIVISION })),
    ...staff.map((s) => ({ kind: "staff" as const, personId: s.id, name: s.name, status: s.status, division: divisionLabel(s.division) })),
  ];
  const people = everyone
    // Yang sudah keluar hanya tampil di minggu yang sudah lewat, sebagai riwayat.
    .filter((p) => p.status === "AKTIF" || (scheduled.has(p.personId) && (p.status !== "NONAKTIF" || sunday < today)))
    .map(({ kind, personId, name, division, status }): SchedulePerson => ({ kind, personId, name, division, isActive: status !== "NONAKTIF" }))
    .toSorted((a, b) => a.name.localeCompare(b.name, "id", { numeric: true }));

  const weekLabel = `${formatDay(monday)} sampai ${formatDate(sunday)}`;

  return (
    <>
      <PageHeader {...pageTitle("attendance", "schedule")}>
        <DateParamInput kind="date" value={date} />
      </PageHeader>
      <PageBody>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-base font-bold">
            {weekLabel}
          </h2>
          <Link className={NAV} href={hrefWith(ROUTES.attendanceSchedule, { date: shiftDate(monday, -7) })}>
            Minggu sebelumnya
          </Link>
          <Link className={NAV} href={hrefWith(ROUTES.attendanceSchedule, { date: shiftDate(monday, 7) })}>
            Minggu berikutnya
          </Link>
        </div>
        {people.length === 0 ? (
          <EmptyState title="Belum ada host atau karyawan aktif." />
        ) : (
          <ScheduleForm key={monday} people={people} days={days} saved={saved} previous={previous} shifts={company.shifts} agencyName={viewer.agencyName} weekLabel={weekLabel} canEdit={can(viewer.role, "live")} canAddStaff={canSeeFinance(viewer.role)} today={today} />
        )}
        {canSeeFinance(viewer.role) && staff.length === 0 && <NoStaffNotice />}
      </PageBody>
    </>
  );
}
