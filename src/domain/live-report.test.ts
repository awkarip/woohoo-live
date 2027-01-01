import { describe, expect, it } from "vitest";
import { applyReport, findOverlaps, parseReport, reportHours, type LiveReport, type ReportForm } from "./live-report";
import { account, session } from "./test-helpers";

const TODAY = "2026-12-10";
const form: ReportForm = {
  date: TODAY, accountId: "a1", start: "11:50", duration: "0:50", peakViewers: "175", diamonds: "3.420", usd: "13,67", rewardPct: "40",
  newFollowers: "25", hasViolation: "no", violation: "", note: " ok ",
};
const report = (changes: Partial<LiveReport> = {}): LiveReport => ({
  id: "r1", hostId: "h1", date: "2026-12-01", accountId: "a1", startMin: 600, durationMin: 60, peakViewers: 1, diamonds: 500, usd: 0.1, rewardPct: 40,
  newFollowers: 0, violation: "", note: "", status: "pending", reviewNote: "", sessionId: null, ...changes,
});
const errorOf = (changes: Partial<ReportForm>, nowMin = 1000) => {
  const result = parseReport({ ...form, ...changes }, TODAY, nowMin);
  return result.ok ? null : result.error;
};

describe("membaca laporan", () => {
  it("angka dan jam terbaca", () => {
    expect(parseReport(form, TODAY, 1000)).toEqual({
      ok: true,
      value: { date: TODAY, accountId: "a1", startMin: 710, durationMin: 50, peakViewers: 175, diamonds: 3420, usd: 13.67, rewardPct: 40, newFollowers: 25, violation: "", note: "ok" },
    });
  });

  it.each<[string, Partial<ReportForm>, RegExp]>([
    ["tanggal besok", { date: "2026-12-11" }, /7 hari/],
    ["lebih dari 7 hari", { date: "2026-12-02" }, /7 hari/],
    ["tanpa akun", { accountId: "" }, /akun/],
    ["durasi nol", { duration: "0:00" }, /Durasi/],
    ["Diamonds kosong", { diamonds: "" }, /Diamonds/],
    ["USD meragukan", { usd: "1.500" }, /USD/],
    ["rewards di atas 100", { rewardPct: "101" }, /rewards/],
    ["pelanggaran belum dipilih", { hasViolation: "" }, /pelanggaran/],
    ["ada pelanggaran tanpa keterangan", { hasViolation: "yes" }, /pelanggarannya/],
  ])("menolak %s", (_, changes, message) => expect(errorOf(changes)).toMatch(message));

  it("batas 7 hari ikut boleh, dan jam yang belum lewat ditolak hanya untuk hari ini", () => {
    expect(errorOf({ date: "2026-12-03" })).toBeNull();
    expect(errorOf({}, 700)).toMatch(/belum lewat/);
    expect(errorOf({ date: "2026-12-09" }, 700)).toBeNull();
  });

  it("keterangan dibuang kalau tidak ada pelanggaran", () => {
    const result = parseReport({ ...form, violation: "sisa ketikan" }, TODAY, 1000);
    expect(result.ok && result.value.violation).toBe("");
  });
});

it("jam bertabrakan, termasuk lewat tengah malam", () => {
  const night = report({ id: "r2", date: "2026-11-30", startMin: 1400, durationMin: 700 });
  const late = report({ id: "r3", startMin: 660 });
  expect(findOverlaps(report(), [report(), night, late])).toEqual([night]);
  expect(findOverlaps(report(), [{ ...night, status: "rejected" }, { ...night, hostId: "h2" }])).toEqual([]);
  expect(reportHours(night)).toBe("23:20-11:00");
});

describe("masuk ke Input Live", () => {
  const times = { scheduleMin: 540, checkInMin: 545 };

  it("mengisi sesi baru, juga kalau sebelumnya tercatat libur", () => {
    const value = { hostId: "h1", status: "HADIR", ...times, note: "", accounts: [{ slot: 1, accountId: "a1", durationMin: 60, coins: 500, usd: 0.1, violation: "" }] };
    expect(applyReport(report(), undefined, 0, times)).toEqual({ ok: true, value });
    expect(applyReport(report(), session({ status: "LIBUR", accounts: [] }), 0, times)).toEqual({ ok: true, value });
    expect(applyReport(report(), undefined, 0, { ...times, checkInMin: null }).ok).toBe(false);
  });

  it("tidak mengubah sesi yang diketik manual", () => {
    expect(applyReport(report(), session(), 0, times)).toEqual({ ok: true, value: null });
  });

  it("laporan kedua dijumlahkan ke akun yang sama, tanpa mengubah jam masuk", () => {
    const old = session({ accounts: [account({ usd: 0.2, violation: "39%" })] });
    const lowered = applyReport(report({ violation: "musik", rewardPct: 19.5 }), undefined, 0, times);
    expect(lowered.ok && lowered.value?.accounts[0]?.violation).toBe("musik (19,5%)");
    const result = applyReport(report({ violation: "musik" }), old, 1, times);
    expect(result.ok && result.value).toMatchObject({ scheduleMin: 360, checkInMin: 370, accounts: [{ slot: 1, durationMin: 545, coins: 1500, usd: 0.3, violation: "39% + musik" }] });
  });

  it("akun lain menjadi akun 2, dan akun ketiga ditolak", () => {
    const result = applyReport(report({ accountId: "a2" }), session(), 1, times);
    expect(result.ok && result.value?.accounts.map((a) => [a.slot, a.accountId])).toEqual([[1, "a1"], [2, "a2"]]);
    const full = session({ accounts: [account(), account({ slot: 2, accountId: "a2" })] });
    expect(applyReport(report({ accountId: "a3" }), full, 1, times)).toMatchObject({ ok: false });
  });

  it("menolak durasi lebih dari 24 jam", () => {
    expect(applyReport(report({ durationMin: 1000 }), session(), 1, times)).toMatchObject({ ok: false });
  });
});
