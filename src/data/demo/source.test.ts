import { describe, expect, it } from "vitest";
import { shiftMonth } from "@/domain/calendar";
import type { Viewer } from "@/data/viewer";
import { demoSource as queries } from "./source";

const ownerA: Viewer = { name: "A", role: "owner", agencyId: "demo-a", agencyName: "A" };
const officerA: Viewer = { ...ownerA, role: "officer" };
const ownerB: Viewer = { ...ownerA, agencyId: "demo-b" };

describe("pemisahan data", () => {
  it("dua agensi memakai kode yang sama, tapi datanya tidak tercampur", async () => {
    const month = await queries.getLatestMonth(ownerA);
    const read = async (viewer: Viewer) => [
      ...(await queries.listHosts(viewer)),
      ...(await queries.listAccounts(viewer)),
      ...(await queries.listCashCategories(viewer)),
      ...(await queries.listSessionsByMonth(viewer, month)),
      ...(await queries.listCashByMonth(viewer, month)),
    ];
    const [a, b] = [await read(ownerA), await read(ownerB)];
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
    expect(a.every((row) => row.id.startsWith("demo-a-"))).toBe(true);
    expect(b.every((row) => row.id.startsWith("demo-b-"))).toBe(true);
    expect((await queries.listHosts(ownerA))[0]?.code).toBe((await queries.listHosts(ownerB))[0]?.code);
  });

  it("agensi yang tidak dikenal ditolak", async () => {
    await expect(queries.listHosts({ ...ownerA, agencyId: "lain" })).rejects.toThrow("Agensi");
  });
});

describe("officer", () => {
  it("tidak menerima gaji dan saldo", async () => {
    // Bulan pertama selalu penuh, jadi pasti ada transaksi gaji tanggal 28.
    const month = await queries.getLatestMonth(ownerA);
    const months = [month, shiftMonth(month, -1)];
    const salary = (await queries.listCashCategories(ownerA)).filter((c) => c.isSensitive).map((c) => c.id);
    const cashOf = async (viewer: Viewer) =>
      (await Promise.all(months.map((m) => queries.listCashByMonth(viewer, m)))).flat();

    expect((await cashOf(ownerA)).some((t) => salary.includes(t.categoryId))).toBe(true);
    expect((await cashOf(officerA)).length).toBeGreaterThan(0);
    expect((await cashOf(officerA)).some((t) => salary.includes(t.categoryId))).toBe(false);
    expect((await queries.listCashCategories(officerA)).some((c) => c.isSensitive)).toBe(false);
    expect(await queries.getOpeningBalance(officerA, month)).toBe(null);
    expect(await queries.getOpeningBalance(ownerA, month)).not.toBe(null);
  });
});

describe("menyimpan host di mode contoh", () => {
  it("menambah dengan kode berikutnya, mengubah, dan tidak menyentuh agensi lain", async () => {
    const before = await queries.listHosts(ownerB).then((hosts) => structuredClone(hosts));
    const input = { id: null, name: "MIRA", type: "TRAINING", status: "AKTIF" } as const;
    expect(await queries.saveHost(ownerA, input)).toEqual({ ok: true });
    const added = (await queries.listHosts(ownerA)).at(-1);
    expect(added).toMatchObject({ code: "H13", name: "MIRA" });

    await queries.saveHost(ownerA, { ...input, id: added?.id ?? null, status: "NONAKTIF" });
    expect((await queries.listHosts(ownerA)).at(-1)).toMatchObject({ code: "H13", status: "NONAKTIF" });
    expect(await queries.listHosts(ownerB)).toEqual(before);
  });

  it("tidak bisa mengubah host agensi lain", async () => {
    const [other] = await queries.listHosts(ownerB);
    const result = await queries.saveHost(ownerA, { id: other?.id ?? "", name: "X", type: "TRAINING", status: "AKTIF" });
    expect(result.ok).toBe(false);
  });
});
