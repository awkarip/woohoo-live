import { describe, expect, it } from "vitest";
import type { AttendanceRow } from "./attendance";
import { compareWithAttendance, syncKey } from "./session-sync";
import type { LiveSession } from "./types";

const session: LiveSession = {
  id: "s1", code: "S0001", date: "2026-12-10", hostId: "h1", status: "HADIR", scheduleMin: 480, checkInMin: 500, note: "", review: null,
  accounts: [{ slot: 1, accountId: "a1", durationMin: 300, coins: 1000, usd: 4, violation: "" }],
};
const empty = { ...session, checkInMin: null, accounts: [{ slot: 1 as const, accountId: "a1", durationMin: null, coins: 0, usd: 0, violation: "" }] };
const row: AttendanceRow = {
  kind: "host", personId: "h1", date: session.date, scheduleMin: 480, scheduleEndMin: null, inMin: 500, outMin: 900, workedMin: 400,
  lateMin: 20, earlyMin: 0, status: "HADIR", hasScan: true, correction: null,
};
const plan = (startMin: number) => ({ plan: { startMin, endMin: null }, mark: null });

describe("sesi tersimpan dibanding Absensi", () => {
  it("yang sama atau tanpa keterangan di Absensi tidak diperingatkan", () => {
    expect(compareWithAttendance({ session, planned: plan(480), row })).toBeNull();
    expect(compareWithAttendance({ session, planned: undefined, row: undefined })).toBeNull();
    expect(compareWithAttendance({ session: { ...empty, status: "SAKIT" }, planned: plan(480), row: undefined })).toBeNull();
  });

  it("jam masuk yang dikoreksi bisa disamakan", () => {
    const result = compareWithAttendance({ session, planned: plan(480), row: { ...row, inMin: 485, correction: "lupa scan" } });
    expect(result?.changes).toEqual([{ label: "Jam masuk", saved: "8:20", attendance: "8:05" }]);
    expect(result?.next).toEqual({ status: "HADIR", scheduleMin: 480, checkInMin: 485, note: "" });
  });

  it("scan yang terlalu telat belum dipercaya sampai dikoreksi", () => {
    const late = { ...row, inMin: 800, lateMin: 320 };
    expect(compareWithAttendance({ session, planned: plan(480), row: late })).toBeNull();
    expect(compareWithAttendance({ session, planned: plan(480), row: { ...late, correction: "memang telat" } })?.next?.checkInMin).toBe(800);
  });

  it("jadwal yang diganti setelah disimpan kelihatan, termasuk jadi libur", () => {
    expect(compareWithAttendance({ session, planned: plan(540), row })?.changes).toEqual([{ label: "Jadwal", saved: "8:00", attendance: "9:00" }]);
    expect(compareWithAttendance({ session, planned: { plan: null, mark: null }, row })?.next?.scheduleMin).toBeNull();
    expect(compareWithAttendance({ session, planned: { plan: null, mark: "SAKIT" }, row })).toBeNull();
  });

  it("status baru mengganti tanpa keterangan, dan cuti menjadi libur dengan keterangan", () => {
    const absent = { ...empty, status: "TANPA KETERANGAN" as const };
    expect(compareWithAttendance({ session: absent, planned: { ...plan(480), mark: "SAKIT" }, row: undefined })?.next).toMatchObject({ status: "SAKIT", note: "" });
    expect(compareWithAttendance({ session: absent, planned: { ...plan(480), mark: "CUTI" }, row: undefined })?.next).toMatchObject({ status: "LIBUR", note: "Cuti" });
    expect(compareWithAttendance({ session: { ...empty, status: "LIBUR" }, planned: { ...plan(480), mark: "CUTI" }, row: undefined })).toBeNull();
  });

  it("hasil live tidak pernah dihapus atau dikarang", () => {
    expect(compareWithAttendance({ session, planned: { ...plan(480), mark: "SAKIT" }, row: undefined })).toMatchObject({ next: null });
    expect(compareWithAttendance({ session: { ...empty, status: "SAKIT" }, planned: undefined, row })).toEqual({
      changes: [{ label: "Status", saved: "Sakit", attendance: "Hadir, masuk 8:20" }],
      next: null,
    });
  });

  it("kuncinya berubah kalau Absensi berubah lagi", () => {
    const at = (inMin: number) => compareWithAttendance({ session, planned: undefined, row: { ...row, inMin } });
    const [a, b] = [at(485), at(486)];
    expect(a && b && syncKey(a) !== syncKey(b)).toBe(true);
  });
});
