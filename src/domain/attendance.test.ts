import { describe, expect, it } from "vitest";
import {
  buildAttendance, findAbsences, findUnknownPins, parseCorrection, parsePin, parseScanText, parseScanTime, reliableCheckIn, summarizeAttendance, toScan,
  type AttendanceCorrection, type AttendancePerson, type ShiftPlan,
} from "./attendance";

const person = (scheduleMin: number | null, schedules: [string, ShiftPlan | null][] = []): AttendancePerson => ({
  kind: "host", personId: "h1", name: "ALYA", pin: "5", scheduleMin, division: "Host", schedules: new Map(schedules), statuses: new Map(),
});
const build = (scheduleMin: number | null, times: string[], corrections: AttendanceCorrection[] = [], range = { from: "2026-11-01", to: "2026-11-30" }) =>
  buildAttendance({ people: [person(scheduleMin)], scans: times.map((at) => ({ pin: "5", at })), corrections, ...range, today: "2026-12-01" });

describe("masuk dan pulang dari scan", () => {
  it("scan pertama jadi masuk, terakhir jadi pulang, yang di tengah diabaikan", () => {
    expect(build(480, ["2026-11-03 17:10", "2026-11-03 08:05", "2026-11-03 12:00"])).toMatchObject([
      { date: "2026-11-03", inMin: 485, outMin: 1030, workedMin: 545, lateMin: 5, status: "HADIR" },
    ]);
  });

  it("pulang lewat tengah malam tetap milik hari masuknya", () => {
    expect(build(1320, ["2026-11-03 21:55", "2026-11-04 06:10", "2026-11-04 22:03", "2026-11-05 06:00"])).toMatchObject([
      { date: "2026-11-03", workedMin: 495, lateMin: 0 },
      { date: "2026-11-04", lateMin: 3, outMin: 360 },
    ]);
  });

  it("jadwal dekat tengah malam memakai tanggal jadwalnya, bukan tanggal scan", () => {
    expect(build(1425, ["2026-11-04 00:05", "2026-11-04 07:00"])).toMatchObject([{ date: "2026-11-03", lateMin: 20 }]);
    expect(build(10, ["2026-11-03 23:50", "2026-11-04 07:00"])).toMatchObject([{ date: "2026-11-04", lateMin: 0 }]);
  });

  it("scan berulang di depan mesin bukan pulang", () => {
    expect(build(480, ["2026-11-03 08:00", "2026-11-03 08:02"])).toMatchObject([{ outMin: null, status: "PERLU DICEK" }]);
  });

  it("lupa scan pulang tidak menyeret hari berikutnya", () => {
    expect(build(480, ["2026-11-03 08:00", "2026-11-04 08:00", "2026-11-04 17:00"]).map((r) => [r.date, r.status])).toEqual([
      ["2026-11-03", "PERLU DICEK"],
      ["2026-11-04", "HADIR"],
    ]);
  });

  it("jadwal di tanggal itu menang dari jadwal biasa", () => {
    const people = [person(480, [["2026-11-03", { startMin: 540, endMin: null }]])];
    const scans = [{ pin: "5", at: "2026-11-03 09:10" }];
    expect(buildAttendance({ people, scans, corrections: [], from: "2026-11-03", to: "2026-11-03", today: "2026-11-03" })).toMatchObject([
      { lateMin: 10, status: "BELUM PULANG" },
    ]);
  });

  it("masuk di hari libur tidak dihitung telat dari jadwal biasa", () => {
    const people = [person(480, [["2026-11-03", null]])];
    const scans = [{ pin: "5", at: "2026-11-03 09:10" }, { pin: "5", at: "2026-11-03 15:00" }];
    expect(buildAttendance({ people, scans, corrections: [], from: "2026-11-03", to: "2026-11-03", today: "2026-11-03" })).toMatchObject([
      { scheduleMin: null, lateMin: 0, status: "HADIR" },
    ]);
  });

  it("scan yang jauh dari jadwal harus dicek dan tidak mengisi Input Live", () => {
    const [row] = build(480, ["2026-11-03 17:00"]);
    expect(row).toMatchObject({ status: "PERLU DICEK" });
    expect(row && reliableCheckIn(row)).toBeNull();
    const [normal] = build(480, ["2026-11-03 08:20"]);
    expect(normal && reliableCheckIn(normal)).toBe(500);
  });

  it("koreksi menggantikan jam mesin, juga di hari tanpa scan", () => {
    const fix = (date: string) => ({ kind: "host" as const, personId: "h1", date, inMin: 480, outMin: 60, reason: "Lupa scan" });
    expect(build(480, ["2026-11-03 17:00"], [fix("2026-11-03"), fix("2026-11-05")])).toMatchObject([
      { date: "2026-11-03", inMin: 480, workedMin: 1020, lateMin: 0, status: "HADIR", correction: "Lupa scan" },
      { date: "2026-11-05" },
    ]);
  });

  it("scan dari luar bulan hanya dipakai untuk melengkapi shift", () => {
    expect(build(1320, ["2026-10-31 22:00", "2026-11-01 06:00", "2026-11-30 22:00", "2026-12-01 06:00"])).toMatchObject([{ date: "2026-11-30", outMin: 360 }]);
  });
});

describe("jadwal dengan jam pulang", () => {
  const early = (plan: ShiftPlan, out: string, today = "2026-12-01") =>
    buildAttendance({
      people: [person(null, [["2026-11-03", plan]])], scans: ["2026-11-03 22:00", out].map((at) => ({ pin: "5", at })),
      corrections: [], from: "2026-11-01", to: "2026-11-30", today,
    })[0]?.earlyMin;

  it("menghitung pulang cepat, juga lewat tengah malam", () => {
    const night = { startMin: 1320, endMin: 360 };
    expect(early(night, "2026-11-04 05:40")).toBe(20);
    expect(early(night, "2026-11-04 06:30")).toBe(0);
    expect(early(night, "2026-11-03 23:50")).toBe(370);
    expect(early({ startMin: 1320, endMin: null }, "2026-11-04 05:40")).toBe(0);
  });

  it("hari ini belum dihitung pulang cepat", () => {
    expect(early({ startMin: 1320, endMin: 360 }, "2026-11-03 23:50", "2026-11-03")).toBe(0);
  });
});

describe("tidak masuk", () => {
  const plan = { startMin: 480, endMin: null };
  const range = { from: "2026-11-01", to: "2026-11-30", today: "2026-11-06" };
  // Scan orang lain, tanda mesinnya hidup.
  const scans = ["2026-11-03", "2026-11-04", "2026-11-06"].map((date) => ({ pin: "9", at: `${date} 08:00` }));
  const missed = (who: AttendancePerson, own: string[] = []) => {
    const all = [...scans, ...own.map((at) => ({ pin: "5", at }))];
    const rows = buildAttendance({ people: [who], scans: all, corrections: [], ...range });
    return findAbsences({ people: [who], rows, scans: all, ...range }).map((m) => `${m.date} ${m.status}`).toSorted();
  };
  const week = person(null, [["2026-11-03", plan], ["2026-11-04", null], ["2026-11-05", plan], ["2026-11-06", plan]]);

  it("hanya hari lewat yang dijadwalkan, bukan libur, hari ini, atau saat mesin mati", () => {
    expect(missed(week)).toEqual(["2026-11-03 TIDAK MASUK"]);
    expect(missed(week, ["2026-11-03 08:00"])).toEqual([]);
  });

  it("memakai status yang diisi orang, dan tanpa PIN dilewati", () => {
    expect(missed({ ...week, statuses: new Map([["2026-11-03", "SAKIT"]]) })).toEqual(["2026-11-03 SAKIT"]);
    expect(missed({ ...week, statuses: new Map([["2026-11-03", "LIBUR"]]) })).toEqual([]);
    expect(missed({ ...week, statuses: new Map([["2026-11-05", "TANPA KETERANGAN"]]) })).toEqual(["2026-11-03 TIDAK MASUK", "2026-11-05 TANPA KETERANGAN"]);
    expect(missed({ ...week, pin: null })).toEqual([]);
  });

  it("cuti hari ini dihitung, yang akan datang belum, dan yang scan tetap hadir", () => {
    const leave = { ...person(null), statuses: new Map([["2026-11-06", "CUTI"], ["2026-11-07", "CUTI"]] as const) };
    expect(missed(leave)).toEqual(["2026-11-06 CUTI"]);
    expect(missed(leave, ["2026-11-06 08:00"])).toEqual([]);
  });
});

it("rekap menjumlahkan hari, telat, dan yang perlu dicek", () => {
  const rows = build(480, ["2026-11-03 08:10", "2026-11-03 17:10", "2026-11-04 07:50"]);
  expect(summarizeAttendance(rows)).toEqual({ days: 2, lateDays: 1, lateMin: 10, earlyDays: 0, earlyMin: 0, workedMin: 540, needsCheck: 1 });
});

it("menemukan PIN yang belum punya orang", () => {
  const scans = [{ pin: "9", at: "2026-11-03 08:00" }, { pin: "9", at: "2026-11-04 08:00" }, { pin: "5", at: "2026-11-04 08:00" }];
  expect(findUnknownPins(scans, [{ kind: "host", personId: "h1", pin: "5", scheduleMin: null }])).toEqual([{ pin: "9", scans: 2, lastAt: "2026-11-04 08:00" }]);
});

describe("membaca isian", () => {
  it("jam webhook dan API menghasilkan scan yang sama", () => {
    expect(parseScanTime("2026-11-03 08:05")).toBe(parseScanTime("2026-11-03 08:05:59"));
    expect(parseScanTime("2026-02-30 08:05")).toBeNull();
    expect(toScan("007", "2026-11-03 08:05")).toEqual({ pin: "7", at: "2026-11-03 08:05" });
    expect(toScan("a b", "2026-11-03 08:05")).toBeNull();
  });

  it("tabel yang ditempel boleh punya judul, nama, dan beberapa jam", () => {
    const text = "PIN\tNama\tTanggal\tScan 1\tScan 2\n5\tALYA\t03/11/2026\t08:05\t17:10:22\n6\tBUNGA\t2026-11-03 9:00\n5\tALYA\t03/11/2026\t08:05";
    expect(parseScanText(text)).toEqual({
      ok: true,
      value: [{ pin: "5", at: "2026-11-03 08:05" }, { pin: "5", at: "2026-11-03 17:10" }, { pin: "6", at: "2026-11-03 09:00" }],
    });
  });

  it.each([["5\t31/02/2026\t08:05"], ["5\t03/11/2026"], ["5\t03/11/2026\t08:05\nrusak"], [""]])("menolak %j", (text) => {
    expect(parseScanText(text).ok).toBe(false);
  });

  it("PIN dan koreksi", () => {
    expect(parsePin({ pin: "05", person: "staff:s1", schedule: "9:00" })).toEqual({ ok: true, value: { pin: "5", person: { kind: "staff", personId: "s1" }, scheduleMin: 540 } });
    expect(parsePin({ pin: "5", person: "lain", schedule: "" }).ok).toBe(false);
    expect(parseCorrection({ checkIn: "", checkOut: "", reason: "" })).toEqual({ ok: true, value: null });
    expect(parseCorrection({ checkIn: "", checkOut: "17:00", reason: "x" }).ok).toBe(false);
    expect(parseCorrection({ checkIn: "8:00", checkOut: "17:00", reason: "" }).ok).toBe(false);
    expect(parseCorrection({ checkIn: "8:00", checkOut: "", reason: "Mesin mati" })).toEqual({ ok: true, value: { inMin: 480, outMin: null, reason: "Mesin mati" } });
  });
});
