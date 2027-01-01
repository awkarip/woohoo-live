import { describe, expect, it } from "vitest";
import { closeProblem, closeWarnings, datesToReview, reopenProblem, type Closing } from "./closing";
import { session } from "./test-helpers";

const closed = (month: string): Closing => ({ month, closedAt: "2026-12-01T00:00:00Z", balance: 0, profit: 0 });
const approved = { result: "approved", note: "" } as const;

describe("menutup bulan", () => {
  const problem = (month: string, closings: Closing[] = [], firstMonth: string | null = "2026-10") =>
    closeProblem({ month, thisMonth: "2026-12", firstMonth, closings }, (m) => m);

  it("harus berurutan sejak bulan saldo awal", () => {
    expect(problem("2026-10")).toBe(null);
    expect(problem("2026-11")).toBe("Tutup dulu 2026-10.");
    expect(problem("2026-11", [closed("2026-10")])).toBe(null);
  });

  it("menolak bulan berjalan, sudah ditutup, dan tanpa saldo awal", () => {
    expect(problem("2026-12")).toMatch(/belum selesai/);
    expect(problem("2026-10", [closed("2026-10")])).toMatch(/sudah tutup/);
    expect(problem("2026-09")).toMatch(/Saldo awal/);
    expect(problem("2026-10", [], null)).toMatch(/Saldo awal/);
  });

  it("dibuka mulai dari bulan terakhir", () => {
    const closings = [closed("2026-10"), closed("2026-11")];
    expect(reopenProblem("2026-11", closings)).toBe(null);
    expect(reopenProblem("2026-10", closings)).toMatch(/sesudahnya/);
    expect(reopenProblem("2026-12", closings)).toMatch(/belum tutup/);
  });
});

describe("peringatan", () => {
  it("kosong kalau semuanya beres", () => {
    expect(closeWarnings({ sessions: [session({ review: approved })], hasRate: true, unpaidStaff: 0, pendingReports: 0, unpaidPartners: 0, missingReceipts: 0, paidHostIds: ["h1"] })).toEqual([]);
    expect(closeWarnings({ sessions: [session({ review: approved })], hasRate: true, unpaidStaff: 0, pendingReports: 0, unpaidPartners: 0, missingReceipts: 0, paidHostIds: null })).toEqual([]);
  });

  it("menghitung per masalah, dan gaji per host", () => {
    const sessions = [session({ checkInMin: null }), session({ review: { result: "rejected", note: "" } }), session({ hostId: "h2", review: approved })];
    expect(closeWarnings({ sessions, hasRate: false, unpaidStaff: 2, pendingReports: 0, unpaidPartners: 1, missingReceipts: 3, paidHostIds: [] })).toEqual([
      "1 data live belum lengkap.",
      "1 data live ditolak dan belum diperbaiki.",
      "1 data live belum diperiksa.",
      "Kurs belum diisi, jadi omzet belum bisa dihitung.",
      "Gaji 2 host belum tercatat dibayar.",
      "Gaji 2 karyawan belum tercatat dibayar.",
      "Bonus 1 host luar atau sub agent belum tercatat dibayar.",
      "3 uang keluar belum ada bukti.",
    ]);
  });
});

it("tanggal yang perlu diperiksa tidak termasuk yang sudah disetujui", () => {
  const sessions = [session({ date: "2026-12-03" }), session(), session({ review: { result: "rejected", note: "" } }), session({ date: "2026-12-02", review: approved })];
  expect(datesToReview(sessions)).toEqual([{ date: "2026-12-01", count: 2 }, { date: "2026-12-03", count: 1 }]);
});
