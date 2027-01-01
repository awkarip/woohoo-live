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

  it("manager, agensi lain, dan yang belum login ditolak", async () => {
    await expect(as(db, A.manager, (run) => setRate(run, A.agency, "2026-10-01", 1000))).rejects.toThrow(DENIED);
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

  it("manager dan agensi lain ditolak", async () => {
    await expect(as(db, A.manager, (run) => setOpening(run, A.agency, "2026-10-01", 1))).rejects.toThrow(DENIED);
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

describe("profil agensi", () => {
  const save = (run: Run, agency: string) => run("select public.save_agency_profile($1, 'Nama Baru', 'Jl. Baru', 'Budi')", [agency]);
  const shifts = (run: Run, agency: string) => run("select public.save_agency_shifts($1, $2)", [agency, JSON.stringify([{ name: "Pagi", start_min: 420 }])]);

  it("owner menyimpan, dua-duanya tercatat di log, dan jam tidak menghapus alamat", async () => {
    const result = await as(db, A.owner, async (run) => {
      await save(run, A.agency);
      await shifts(run, A.agency);
      return {
        profile: await run("select a.name, s.address, s.approver, jsonb_array_length(s.shifts) as shifts from public.agencies a join public.agency_settings s on s.agency_id = a.id"),
        logs: await run("select distinct table_name from public.audit_logs where actor_id = $1 order by 1", [A.owner]),
      };
    });
    expect(result.profile).toEqual([{ name: "Nama Baru", address: "Jl. Baru", approver: "Budi", shifts: 1 }]);
    expect(result.logs).toEqual([{ table_name: "agencies" }, { table_name: "agency_settings" }]);
  });

  it("role lain membaca tapi tidak bisa mengubah", async () => {
    for (const user of [A.manager, A.talentManager, A.production]) {
      expect(await as(db, user, (run) => run("select address from public.agency_settings"))).toEqual([{ address: "Jl. Contoh" }]);
      await expect(as(db, user, (run) => save(run, A.agency))).rejects.toThrow(DENIED);
      await expect(as(db, user, (run) => shifts(run, A.agency))).rejects.toThrow(DENIED);
      expect(await as(db, user, (run) => run("update public.agencies set name = 'X' returning id"))).toEqual([]);
    }
  });

  it("agensi lain, host, mantan, dan yang belum login ditolak", async () => {
    for (const user of [B.owner, A.hostUser, A.inactive, null]) await expect(as(db, user, (run) => save(run, A.agency))).rejects.toThrow(DENIED);
    await expect(as(db, A.owner, (run) => run("update public.agencies set status = 'inactive'"))).rejects.toThrow(DENIED);
  });
});
