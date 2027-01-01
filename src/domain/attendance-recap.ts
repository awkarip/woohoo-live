/** Rekap absensi sebulan: status tiap orang per tanggal, dan totalnya. */
import {
  ABSENCE_STATUSES, countAbsences, summarizeAttendance,
  type AbsenceStatus, type AbsentDay, type AttendancePerson, type AttendanceRow, type AttendanceStatus, type AttendanceSummary,
} from "./attendance";
import type { SessionStatus } from "./types";

export type DayStatus = AttendanceStatus | AbsenceStatus | SessionStatus;

/** null kalau tidak ada scan, status, atau libur di tanggal itu. */
export function dayStatus(person: AttendancePerson, date: string, row: AttendanceRow | undefined, isMissed: boolean): DayStatus | null {
  if (row) return row.status;
  const status = person.statuses.get(date);
  if (status && status !== "HADIR") return status;
  if (isMissed) return "TIDAK MASUK";
  return person.schedules.get(date) === null ? "LIBUR" : null;
}

export interface RecapDay {
  date: string;
  /** Selalu null untuk tanggal yang belum lewat. */
  status: DayStatus | null;
  row: AttendanceRow | undefined;
}

export interface RecapTotal extends AttendanceSummary {
  absent: Record<AbsenceStatus, number>;
  daysOff: number;
  /** Persen dari hari yang seharusnya masuk. null kalau belum ada harinya. */
  presence: number | null;
  /** Rata-rata menit kerja per hari yang jam masuk dan pulangnya lengkap. */
  averageMin: number | null;
}

export interface PersonRecap {
  person: AttendancePerson;
  days: RecapDay[];
  total: RecapTotal;
}

/** Cuti dan public holiday tidak mengurangi persen kehadiran, karena orangnya memang tidak harus masuk. */
const COUNTS_AGAINST: AbsenceStatus[] = ["IZIN", "SAKIT", "TANPA KETERANGAN", "TIDAK MASUK"];

export function totalOf(days: RecapDay[], absences: AbsentDay[]): RecapTotal {
  const rows = days.flatMap((d) => (d.row ? [d.row] : []));
  const summary = summarizeAttendance(rows);
  const count = (status: AbsenceStatus) => countAbsences(absences, status);
  const expected = summary.days + COUNTS_AGAINST.reduce((sum, status) => sum + count(status), 0);
  const complete = rows.filter((r) => r.workedMin !== null).length;
  return {
    ...summary,
    absent: {
      IZIN: count("IZIN"), SAKIT: count("SAKIT"), "TANPA KETERANGAN": count("TANPA KETERANGAN"),
      CUTI: count("CUTI"), "PUBLIC HOLIDAY": count("PUBLIC HOLIDAY"), "TIDAK MASUK": count("TIDAK MASUK"),
    },
    daysOff: days.filter((d) => d.status === "LIBUR").length,
    presence: expected > 0 ? (summary.days / expected) * 100 : null,
    averageMin: complete > 0 ? Math.round(summary.workedMin / complete) : null,
  };
}

interface RecapData {
  people: AttendancePerson[];
  rows: AttendanceRow[];
  absences: AbsentDay[];
  dates: string[];
  today: string;
}

export function buildRecap({ people, rows, absences, dates, today }: RecapData): { recaps: PersonRecap[]; total: RecapTotal } {
  const rowsBy = Map.groupBy(rows, (r) => r.personId);
  const absencesBy = Map.groupBy(absences, (a) => a.personId);
  const recaps = people.map((person): PersonRecap => {
    const own = new Map(rowsBy.get(person.personId)?.map((r) => [r.date, r]));
    const absent = absencesBy.get(person.personId) ?? [];
    const missed = new Set(absent.filter((a) => a.status === "TIDAK MASUK").map((a) => a.date));
    const days = dates.map((date): RecapDay => {
      const row = own.get(date);
      return { date, row, status: date > today ? null : dayStatus(person, date, row, missed.has(date)) };
    });
    return { person, days, total: totalOf(days, absent) };
  });
  return { recaps, total: totalOf(recaps.flatMap((r) => r.days), absences) };
}

/** Jumlah hari tidak hadir, di luar libur. */
export const absentDays = (total: RecapTotal): number => ABSENCE_STATUSES.reduce((sum, status) => sum + total.absent[status], 0);
