import { describe, expect, it } from "vitest";
import { findActive, NAV, navFor, navHref, pageTitle } from "./navigation";

const active = (path: string, query = "") => {
  const found = findActive(NAV, path, new URLSearchParams(query));
  return found && [found.section.label, found.item.label];
};
const hrefOf = (key: string, label: string, query: string) => {
  const item = NAV.find((s) => s.key === key)?.items.find((i) => i.label === label);
  return item && navHref(item, new URLSearchParams(query));
};

describe("menu samping", () => {
  it.each([
    ["/overview", "", ["Beranda", "Beranda"]],
    ["/attendance", "", ["Absensi", "Harian"]],
    ["/attendance", "tab=month", ["Absensi", "Rekap"]],
    ["/attendance/schedule", "date=2026-12-28", ["Absensi", "Jadwal"]],
    ["/cash", "", ["Kas", "Semua transaksi"]],
    ["/cash/income", "sort=name", ["Kas", "Uang masuk"]],
    ["/cash/backstage", "month=2026-12", ["Kas", "Data Backstage"]],
    ["/finance", "", ["Keuangan", "Ringkasan"]],
    ["/finance/closing", "", ["Keuangan", "Tutup buku"]],
    ["/finance/income", "by=wallet", ["Keuangan", "Pendapatan"]],
    ["/finance/hosts", "", ["Keuangan", "Hasil per host"]],
    ["/payroll", "tab=staff&staff=x", ["Gaji", "Karyawan"]],
    ["/sessions/reports/abc", "", ["Input Live", "Input Live"]],
  ])("menandai %s?%s", (path, query, expected) => {
    expect(active(path, query)).toEqual(expected);
  });

  it("alamat di luar menu tidak ditandai", () => {
    expect(active("/recaps")).toBe(null);
  });

  it("membawa bulan dan tanggal, tapi tidak membawa pilihan lain", () => {
    expect(hrefOf("recap", "Per akun", "month=2026-12&sort=usd&page=2")).toBe("/recap?view=account&month=2026-12");
    expect(hrefOf("attendance", "Rekap", "date=2026-12-28")).toBe("/attendance?tab=month&month=2026-12");
    expect(hrefOf("attendance", "Jadwal", "date=2026-12-28&month=2026-11")).toBe("/attendance/schedule?date=2026-12-28");
    expect(hrefOf("cash", "Uang keluar", "month=ngawur")).toBe("/cash/expense");
    expect(hrefOf("settings", "Umum", "month=2026-12")).toBe("/settings");
  });

  it("manager tidak melihat menu owner", () => {
    const sections = navFor("manager");
    expect(sections.map((s) => s.label)).toEqual(["Jadwal saya", "Beranda", "Input Live", "Absensi", "Rekap Live", "Kas", "Host & Akun"]);
    expect(sections.flatMap((s) => s.items.map((i) => i.label))).not.toContain("Mesin & PIN");
    expect(sections.flatMap((s) => s.items.map((i) => i.label))).not.toContain("Data Backstage");
  });

  it("talent manager tidak melihat kas, tim produksi hanya absensi", () => {
    expect(navFor("talent_manager").map((s) => s.label)).toEqual(["Jadwal saya", "Beranda", "Input Live", "Absensi", "Rekap Live", "Host & Akun"]);
    expect(navFor("production").flatMap((s) => s.items.map((i) => i.label))).toEqual(["Jadwal saya", "Harian", "Jadwal", "Rekap"]);
    // Owner tidak punya jadwal kerja.
    expect(navFor("owner")).toEqual(NAV.filter((s) => s.key !== "me"));
  });

  it("judul halaman sama dengan menunya", () => {
    expect(pageTitle("payroll", "staff")).toEqual({ section: "Gaji", title: "Karyawan" });
    expect(pageTitle("cash", "cash").title).toBe("Semua transaksi");
    expect(pageTitle("cash", "expense").title).toBe("Uang keluar");
    expect(pageTitle("attendance", "schedule")).toEqual({ section: "Absensi", title: "Jadwal" });
  });
});
