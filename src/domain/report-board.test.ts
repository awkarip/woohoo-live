import { expect, it } from "vitest";
import type { LiveReport } from "./live-report";
import { reportBoard } from "./report-board";

const TODAY = "2026-11-10";
const report = (id: string, hostId: string, changes: Partial<LiveReport> = {}): LiveReport => ({
  id, hostId, accountId: "a1", date: TODAY, startMin: 430, durationMin: 245, peakViewers: 1, diamonds: 1, usd: 1, rewardPct: 40,
  newFollowers: 0, violation: "", note: "", status: "pending", reviewNote: "", sessionId: null, ...changes,
});
const host = (id: string, scheduleMin: number | null, isAbsent = false) => ({ id, scheduleMin, isAbsent });
const base = { date: TODAY, today: TODAY, nowMin: 600, pending: [], ofDate: [], waiting: [] };

it("memisahkan yang belum lapor, belum jamnya, dan tidak live", () => {
  const board = reportBoard({ ...base, waiting: [host("h3", null), host("h2", 420), host("h4", 900), host("h5", 420, true), host("h1", 360)] });
  expect(board.missing).toEqual(["h1", "h2", "h3"]);
  expect(board.later).toEqual(["h4"]);
});

it("host yang laporannya perlu dicek atau ditolak tidak ditagih lagi", () => {
  const sent = report("r1", "h1");
  const back = report("r2", "h2", { status: "rejected" });
  const board = reportBoard({ ...base, pending: [sent], ofDate: [sent, back], waiting: [host("h1", 360), host("h2", 360)] });
  expect([board.toCheck, board.returned, board.missing]).toEqual([[sent], [back], []]);
});

it("laporan tanggal lain tetap tampil di belakang dan tidak menganggap hari ini sudah lapor", () => {
  const late = report("r1", "h1", { date: "2026-11-08" });
  const now = report("r2", "h2");
  const board = reportBoard({ ...base, pending: [late, now], ofDate: [now], waiting: [host("h1", 360), host("h2", 360)] });
  expect(board.toCheck.map((r) => r.id)).toEqual(["r2", "r1"]);
  expect(board.missing).toEqual(["h1"]);
});

it("laporan ditolak yang datanya sudah diisi tim tidak ditunggu lagi", () => {
  expect(reportBoard({ ...base, ofDate: [report("r1", "h1", { status: "rejected" })] }).returned).toEqual([]);
});

it("tanggal yang belum datang belum ditagih", () => {
  const board = reportBoard({ ...base, date: "2026-11-11", waiting: [host("h1", 360)] });
  expect([board.missing, board.later]).toEqual([[], ["h1"]]);
});
