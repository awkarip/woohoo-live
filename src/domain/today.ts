/** Keadaan kerja satu hari: siapa yang dijadwalkan, sudah masuk, telat, belum scan, atau tidak masuk. */
import { DAY_MARKS, type AttendancePerson, type AttendanceRow, type DayMark } from "./attendance";

export interface TodayBoard {
  scheduled: number;
  present: string[];
  late: { name: string; lateMin: number }[];
  /** Jam masuknya sudah lewat, tapi belum ada scan. Bisa jadi cuma lupa scan. */
  waiting: string[];
  /** Jam masuknya belum tiba. */
  later: string[];
  away: { name: string; mark: DayMark }[];
}

/** Jadwal biasa hanya dipakai untuk yang punya PIN, supaya host lama tidak terbaca belum datang setiap hari. */
function startOn(person: AttendancePerson, date: string): number | null {
  const plan = person.schedules.get(date);
  if (plan !== undefined) return plan?.startMin ?? null;
  return person.pin === null ? null : person.scheduleMin;
}

export function buildToday(people: AttendancePerson[], rows: AttendanceRow[], date: string, nowMin: number): TodayBoard {
  const rowOf = new Map(rows.filter((r) => r.date === date).map((r) => [r.personId, r]));
  const board: TodayBoard = { scheduled: 0, present: [], late: [], waiting: [], later: [], away: [] };
  for (const person of people) {
    const { name, personId, statuses } = person;
    const row = rowOf.get(personId);
    const start = startOn(person, date);
    const status = statuses.get(date);
    const mark = DAY_MARKS.find((m) => m === status);
    if (start !== null) board.scheduled += 1;
    if (row) {
      board.present.push(name);
      if (row.lateMin > 0) board.late.push({ name, lateMin: row.lateMin });
    } else if (mark) board.away.push({ name, mark });
    else if (start !== null && (!status || status === "HADIR")) (start <= nowMin ? board.waiting : board.later).push(name);
  }
  board.late.sort((a, b) => b.lateMin - a.lateMin);
  return board;
}
