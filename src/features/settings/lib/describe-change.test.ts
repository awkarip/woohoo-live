import { describe, expect, it } from "vitest";
import { groupChanges, type ChangeRow } from "@/domain/change-log";
import { describeChanges, formatStamp } from "./describe-change";

let id = 0;
const row = (values: Partial<ChangeRow>): ChangeRow => ({ id: ++id, at: "2026-12-31T20:05:00Z", actorId: "u1", table: "hosts", action: "INSERT", before: null, after: null, ...values });
const names = new Map([["h1", "ALYA"], ["h2", "BUNGA"], ["c1", "Konsumsi"], ["a1", "@alya.live"]]);
const describeAll = (rows: ChangeRow[]) => describeChanges(groupChanges(rows), names);

describe("describeChanges", () => {
  it("hanya menulis kolom yang berubah, sebelum dan sesudahnya", () => {
    const before = { id: "k1", description: "Makan", amount: 1000, category_id: null, updated: 1 };
    const [entry] = describeAll([row({ table: "cash_transactions", action: "UPDATE", before, after: { ...before, amount: 2500, category_id: "c1", updated: 2 } })]);
    expect(entry).toMatchObject({ verb: "Ubah", subject: "Kas", items: [{ title: "Makan", details: ["Nominal: Rp1.000 → Rp2.500", "Kategori: kosong → Konsumsi"] }] });
  });

  it("jadwal yang disimpan bersamaan menjadi satu, lengkap dengan nama dan tanggalnya", () => {
    const schedule = (host: string) => row({ table: "attendance_schedules", after: { host_id: host, work_date: "2026-12-30", start_min: 420 } });
    const entries = describeAll([schedule("h1"), schedule("h2")]);
    expect(entries).toHaveLength(1);
    expect(entries[0]?.items.map((i) => i.title)).toEqual(["ALYA, 30 Des 2026", "BUNGA, 30 Des 2026"]);
  });

  it("hasil live yang dihapus lalu ditulis lagi dibaca sebagai perubahan, dan yang sama dilewati", () => {
    const account = { session_id: "s1", slot: 1, account_id: "a1", coins: 100 };
    const second = { ...account, slot: 2 };
    const at = (action: "INSERT" | "DELETE", data: object) => row({ table: "live_session_accounts", action, [action === "INSERT" ? "after" : "before"]: data });
    const entries = describeAll([at("INSERT", { ...second, id: "b" }), at("INSERT", { ...account, coins: 150 }), at("DELETE", second), at("DELETE", account)]);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ verb: "Ubah", items: [{ title: "@alya.live", details: ["Koin: 100 → 150"] }] });
  });

  it("aturan gaji dibandingkan per isinya", () => {
    const [entry] = describeAll([row({ table: "payroll_rules", action: "UPDATE", before: { rules: { lateFinePerMinute: 1000, absentFine: 5 } }, after: { rules: { lateFinePerMinute: 2000, absentFine: 5 } } })]);
    expect(entry?.items[0]?.details).toEqual(["Terlambat per menit (Rp): 1.000 → 2.000"]);
  });

  it("kunci webhook tidak pernah tampil", () => {
    const device = { name: "Mesin", webhook_key: "rahasia-lama", cloud_id: "X" };
    const entries = describeAll([row({ table: "attendance_devices", action: "UPDATE", before: device, after: { ...device, webhook_key: "rahasia-baru" } }), row({ table: "attendance_devices", after: device })]);
    expect(JSON.stringify(entries)).not.toContain("rahasia");
  });
});

it("jamnya memakai waktu Jakarta", () => expect(formatStamp("2026-12-31T20:05:00Z")).toBe("1 Jan 2027, 03:05"));
