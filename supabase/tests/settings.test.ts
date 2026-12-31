import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, B, createDatabase, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const setRate = (run: Run, agency: string, month: string, rate: number) =>
  run("select public.set_exchange_rate($1, $2, $3)", [agency, month, rate]);
const setOpening = (run: Run, agency: string, month: string, amount: number) =>
  run("select public.set_opening_balance($1, $2, $3)", [agency, month, amount]);
const DENIED = /row-level security|permission denied/;

describe("kurs", () => {
  it("owner menambah bulan baru dan mengganti yang lama", async () => {
    const rows = await as(db, A.owner, async (run) => {
      await setRate(run, A.agency, "2026-11-01", 18000);
      await setRate(run, A.agency, "2026-10-01", 17500.5);
      return run("select month::text, usd_rate::text from public.exchange_rates order by month");
    });
    expect(rows).toEqual([
      { month: "2026-10-01", usd_rate: "17500.50" },
      { month: "2026-11-01", usd_rate: "18000.00" },
    ]);
  });

  it("officer, agensi lain, dan yang belum login ditolak", async () => {
    await expect(as(db, A.officer, (run) => setRate(run, A.agency, "2026-10-01", 1000))).rejects.toThrow(DENIED);
    await expect(as(db, A.owner, (run) => setRate(run, B.agency, "2026-10-01", 1000))).rejects.toThrow(DENIED);
    await expect(as(db, null, (run) => setRate(run, A.agency, "2026-10-01", 1000))).rejects.toThrow(DENIED);
  });
});

describe("saldo awal", () => {
  it("bisa minus, dan memindah bulannya mengosongkan yang lama", async () => {
    const rows = await as(db, A.owner, async (run) => {
      await setOpening(run, A.agency, "2026-11-01", -1234567);
      return run("select month::text, opening_balance::int from public.monthly_closings order by month");
    });
    expect(rows).toEqual([
      { month: "2026-10-01", opening_balance: null },
      { month: "2026-11-01", opening_balance: -1234567 },
    ]);
  });

  it("officer dan agensi lain ditolak", async () => {
    await expect(as(db, A.officer, (run) => setOpening(run, A.agency, "2026-10-01", 1))).rejects.toThrow(DENIED);
    await expect(as(db, A.owner, (run) => setOpening(run, B.agency, "2026-10-01", 1))).rejects.toThrow(DENIED);
    await expect(as(db, null, (run) => setOpening(run, A.agency, "2026-10-01", 1))).rejects.toThrow(DENIED);
  });

  it("ditolak kalau bulan lamanya sudah tutup buku", async () => {
    const move = as(db, A.owner, async (run) => {
      await run("update public.monthly_closings set closed_at = now() where month = '2026-10-01'");
      await setOpening(run, A.agency, "2026-11-01", 5);
    });
    await expect(move).rejects.toThrow(/tutup buku/);
  });
});
