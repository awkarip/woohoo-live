import type { NextRequest } from "next/server";
import { loadAttendance } from "@/data/load-attendance";
import { getViewer } from "@/data/viewer";
import { ABSENCE_STATUSES } from "@/domain/attendance";
import { buildRecap } from "@/domain/attendance-recap";
import { dateRange, daysInMonth, monthOf, todayInJakarta } from "@/domain/calendar";
import { buildExcel, excelResponse, type ExcelSheet } from "@/lib/excel";
import { formatLabel } from "@/lib/format";
import { readMonth } from "@/lib/search-params";
import { recapCode, RECAP_LEGEND } from "./lib/recap-code";

/** Karyawan tidak ikut untuk manager, karena datanya sudah disaring saat dibaca. */
export async function exportAttendance(request: NextRequest): Promise<Response> {
  const viewer = await getViewer();
  const month = readMonth(Object.fromEntries(request.nextUrl.searchParams), monthOf(todayInJakarta()));
  const [from, to] = [`${month}-01`, `${month}-${daysInMonth(month)}`];
  const { people, rows, absences } = await loadAttendance(viewer, from, to);
  const dates = dateRange(from, to);
  const { recaps } = buildRecap({ people, rows, absences, dates, today: todayInJakarta() });
  const personOf = new Map(people.map((p) => [p.personId, p]));

  const summary: ExcelSheet = {
    name: "Rekap",
    columns: [
      { title: "Nama", kind: "text", width: 22 },
      { title: "Divisi", kind: "text", width: 16 },
      { title: "PIN", kind: "text", width: 8 },
      { title: "Kehadiran (%)", kind: "decimal", width: 14 },
      { title: "Hadir", kind: "whole", width: 12 },
      { title: "Hari telat", kind: "whole", width: 12 },
      { title: "Telat (menit)", kind: "whole", width: 14 },
      ...ABSENCE_STATUSES.map((status) => ({ title: formatLabel(status), kind: "whole" as const, width: 17 })),
      { title: "Libur", kind: "whole", width: 10 },
      { title: "Total jam", kind: "duration", width: 12 },
      { title: "Rata-rata jam/hari", kind: "duration", width: 18 },
      { title: "Perlu dicek", kind: "whole", width: 12 },
    ],
    rows: recaps.map(({ person, total }) => [
      person.name, person.division, person.pin, total.presence, total.days, total.lateDays, total.lateMin,
      ...ABSENCE_STATUSES.map((status) => total.absent[status]), total.daysOff, total.workedMin, total.averageMin, total.needsCheck,
    ]),
  };
  const grid: ExcelSheet = {
    name: "Per tanggal",
    columns: [
      { title: "Nama", kind: "text", width: 22 },
      { title: "Divisi", kind: "text", width: 16 },
      ...dates.map((date) => ({ title: String(Number(date.slice(8))), kind: "text" as const, width: 5 })),
    ],
    rows: recaps.map(({ person, days }) => [person.name, person.division, ...days.map((day) => recapCode(day)?.code ?? null)]),
    footer: [[], ...RECAP_LEGEND.map(({ code, label }) => [`${code} = ${label}`])],
  };
  const daily: ExcelSheet = {
    name: "Harian",
    columns: [
      { title: "Tanggal", kind: "date", width: 12 },
      { title: "Nama", kind: "text", width: 22 },
      { title: "Divisi", kind: "text", width: 16 },
      { title: "Jadwal", kind: "duration", width: 10 },
      { title: "Masuk", kind: "duration", width: 10 },
      { title: "Pulang", kind: "duration", width: 10 },
      { title: "Lama", kind: "duration", width: 10 },
      { title: "Telat (menit)", kind: "whole", width: 14 },
      { title: "Status", kind: "text", width: 14 },
      { title: "Koreksi", kind: "text", width: 30 },
    ],
    rows: rows
      .toSorted((a, b) => a.date.localeCompare(b.date))
      .map((r) => [r.date, personOf.get(r.personId)?.name ?? "", personOf.get(r.personId)?.division ?? "", r.scheduleMin, r.inMin, r.outMin, r.workedMin, r.lateMin, formatLabel(r.status), r.correction]),
  };
  const absentDays: ExcelSheet = {
    name: "Tidak hadir",
    columns: [
      { title: "Tanggal", kind: "date", width: 12 },
      { title: "Nama", kind: "text", width: 22 },
      { title: "Status", kind: "text", width: 18 },
    ],
    rows: absences.toSorted((a, b) => a.date.localeCompare(b.date)).map((a) => [a.date, personOf.get(a.personId)?.name ?? "", formatLabel(a.status)]),
  };
  return excelResponse(await buildExcel([summary, grid, daily, absentDays]), `absensi-${month}.xlsx`);
}
