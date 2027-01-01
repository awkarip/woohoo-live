import { expect, it } from "vitest";
import type { AttendancePerson, AttendanceRow } from "./attendance";
import { buildToday } from "./today";

const DATE = "2026-12-10";
const person = (name: string, changes: Partial<AttendancePerson> = {}): AttendancePerson => ({
  kind: "host", personId: name, name, division: "Host", pin: "1", scheduleMin: 540, schedules: new Map(), statuses: new Map(), ...changes,
});
const row = (personId: string, lateMin: number, date = DATE): AttendanceRow => ({
  kind: "host", personId, date, scheduleMin: 540, scheduleEndMin: null, inMin: 540 + lateMin, outMin: null, workedMin: null, lateMin, earlyMin: 0, status: "BELUM PULANG", hasScan: true, correction: null,
});

it("membagi orang menurut jadwal, scan, dan statusnya", () => {
  const people = [
    person("TEPAT"), person("TELAT"), person("BELUM"),
    person("NANTI", { schedules: new Map([[DATE, { startMin: 1200, endMin: null }]]) }),
    person("SAKIT", { statuses: new Map([[DATE, "SAKIT"]]) }),
    person("LIBUR", { schedules: new Map([[DATE, null]]) }),
  ];
  const board = buildToday(people, [row("TEPAT", 0), row("TELAT", 12), row("BELUM", 0, "2026-12-09")], DATE, 600);
  expect(board).toEqual({
    scheduled: 5, present: ["TEPAT", "TELAT"], late: [{ name: "TELAT", lateMin: 12 }],
    waiting: ["BELUM"], later: ["NANTI"], away: [{ name: "SAKIT", mark: "SAKIT" }],
  });
});

it("tanpa PIN dan tanpa jadwal hari itu tidak dihitung", () => {
  expect(buildToday([person("LAMA", { pin: null })], [], DATE, 600).scheduled).toBe(0);
});
