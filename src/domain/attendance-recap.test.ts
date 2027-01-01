import { expect, it } from "vitest";
import { buildAttendance, findAbsences, type AttendancePerson } from "./attendance";
import { absentDays, buildRecap } from "./attendance-recap";
import { dateRange } from "./calendar";

const at = (startMin: number) => ({ startMin, endMin: null });
const person: AttendancePerson = {
  kind: "host", personId: "h1", name: "ALYA", division: "Host", pin: "5", scheduleMin: null,
  schedules: new Map([
    ["2026-11-02", at(480)], ["2026-11-03", at(480)], ["2026-11-04", null], ["2026-11-05", at(480)], ["2026-11-08", at(480)], ["2026-11-09", null],
  ]),
  statuses: new Map([["2026-11-06", "SAKIT"], ["2026-11-07", "CUTI"]]),
};
const range = { from: "2026-11-01", to: "2026-11-10", today: "2026-11-08" };
const scans = [
  { pin: "5", at: "2026-11-02 08:10" }, { pin: "5", at: "2026-11-02 16:00" },
  { pin: "5", at: "2026-11-03 08:00" },
  // Orang lain, tanda mesinnya menyala di tanggal 5.
  { pin: "9", at: "2026-11-05 08:00" },
];
const rows = buildAttendance({ people: [person], scans, corrections: [], ...range });
const absences = findAbsences({ people: [person], rows, scans, ...range });
const { recaps, total } = buildRecap({ people: [person], rows, absences, dates: dateRange(range.from, range.to), today: range.today });

it("setiap tanggal punya statusnya, dan yang belum lewat kosong", () => {
  expect(recaps[0]?.days.map((d) => d.status)).toEqual([null, "HADIR", "PERLU DICEK", "LIBUR", "TIDAK MASUK", "SAKIT", "CUTI", null, null, null]);
});

it("cuti dan libur tidak mengurangi persen kehadiran", () => {
  // Hadir 2 dari 4: sakit dan tidak masuk dihitung, cuti dan libur tidak.
  expect(total).toMatchObject({ days: 2, presence: 50, daysOff: 1, lateDays: 1, lateMin: 10 });
  expect(absentDays(total)).toBe(3);
});

it("rata-rata jam hanya dari hari yang jam pulangnya ada", () => {
  expect(total).toMatchObject({ workedMin: 470, averageMin: 470 });
});

it("tanpa data hasilnya kosong, bukan nol persen", () => {
  expect(buildRecap({ people: [person], rows: [], absences: [], dates: ["2026-11-01"], today: range.today }).total).toMatchObject({ presence: null, averageMin: null });
});
