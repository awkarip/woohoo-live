import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, B, createDatabase, type AgencyIds, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const result = (slot: number, accountId: string, duration: number | null = 60, coins = 500) => ({
  slot,
  account_id: accountId,
  duration_min: duration,
  coins,
  usd: 13.67,
  violation: "39,5%",
});
const present = (x: AgencyIds, hostId = x.host) => ({
  host_id: hostId,
  status: "HADIR",
  schedule_min: 360,
  check_in_min: 370,
  note: "",
  accounts: [result(1, x.account)],
});
const absent = (hostId: string) => ({ host_id: hostId, status: "SAKIT", schedule_min: 360, check_in_min: null, note: "", accounts: [] });

const save = (run: Run, sessions: object[], agency = A.agency, date = "2026-11-03") =>
  run("select public.save_live_sessions($1, $2, $3) as saved", [agency, date, JSON.stringify(sessions)]);
const update = (run: Run, id: string, session: object) =>
  run("select public.update_live_session($1, $2)", [id, JSON.stringify(session)]);
const countOn = (run: Run, date: string) =>
  run("select count(*)::int as n from public.live_sessions where session_date = $1", [date]);

describe("menyimpan banyak host", () => {
  it("officer menyimpan dua host sekaligus, dan log mencatat pelakunya", async () => {
    const rows = await as(db, A.officer, async (run) => {
      const two = { ...present(A), accounts: [result(1, A.account), result(2, A.secondAccount)] };
      expect(await save(run, [two, absent(A.secondHost)])).toEqual([{ saved: 2 }]);
      return run(
        `select s.code, s.status, count(a.id)::int as accounts, coalesce(sum(a.usd), 0)::text as usd
         from public.live_sessions s left join public.live_session_accounts a on a.session_id = s.id
         where s.session_date = '2026-11-03' group by s.code, s.status order by s.code`,
      );
    });
    expect(rows).toEqual([
      { code: "S0002", status: "HADIR", accounts: 2, usd: "27.34" },
      { code: "S0003", status: "SAKIT", accounts: 0, usd: "0" },
    ]);
  });

  it.each<[string, RegExp, () => object[]]>([
    ["satu host tidak lengkap", /BUNGA: isi jam masuk/, () => [present(A), { ...present(A, A.secondHost), check_in_min: null }]],
    ["host yang sama dua kali", /ALYA sudah tercatat/, () => [present(A), absent(A.host)]],
    ["akun 1 dan 2 sama", /duplicate key/, () => [{ ...present(A), accounts: [result(1, A.account), result(2, A.account)] }]],
    ["host agensi lain", /foreign key/, () => [present(A), absent(B.host)]],
    ["akun agensi lain", /foreign key/, () => [{ ...present(A), accounts: [result(1, B.account)] }]],
    ["daftar kosong", /Belum ada host/, () => []],
  ])("tidak ada yang masuk kalau %s", async (_, message, sessions) => {
    // Transaksi sungguhan, bukan yang selalu dibatalkan, supaya terbukti tidak ada sisa.
    await expect(as(db, A.officer, (run) => save(run, sessions()))).rejects.toThrow(message);
    const { rows } = await db.query("select count(*)::int as n from public.live_sessions where session_date = '2026-11-03'");
    expect(rows).toEqual([{ n: 0 }]);
  });

  it("menolak host yang sudah tercatat di tanggal itu", async () => {
    await expect(as(db, A.officer, (run) => save(run, [present(A)], A.agency, "2026-11-02"))).rejects.toThrow(/ALYA sudah tercatat/);
  });
});

describe("mengubah sesi", () => {
  it("mengganti hasil dan menghapus akun 2 yang dibatalkan", async () => {
    const rows = await as(db, A.officer, async (run) => {
      await update(run, A.session, { ...present(A), accounts: [result(1, A.account), result(2, A.secondAccount)] });
      await update(run, A.session, { ...present(A), accounts: [result(1, A.secondAccount, 90, 7)] });
      return run("select slot, account_id, duration_min, coins::int from public.live_session_accounts where session_id = $1", [A.session]);
    });
    expect(rows).toEqual([{ slot: 1, account_id: A.secondAccount, duration_min: 90, coins: 7 }]);
  });

  it("hadir menjadi sakit mengosongkan hasil", async () => {
    const rows = await as(db, A.officer, async (run) => {
      await update(run, A.session, absent(A.host));
      return run("select status, check_in_min from public.live_sessions where id = $1", [A.session]);
    });
    expect(rows).toEqual([{ status: "SAKIT", check_in_min: null }]);
  });

  it("memperbaiki data lama menghapus tanda perlu dicek", async () => {
    await db.query("update public.live_sessions set needs_review = true where id = $1", [A.session]);
    const rows = await as(db, A.officer, async (run) => {
      await update(run, A.session, present(A));
      return run("select needs_review from public.live_sessions where id = $1", [A.session]);
    });
    expect(rows).toEqual([{ needs_review: false }]);
  });
});

describe("hak akses", () => {
  it("tidak bisa menyimpan ke atau mengubah sesi agensi lain", async () => {
    await expect(as(db, A.owner, (run) => save(run, [present(B)], B.agency))).rejects.toThrow(/row-level security/);
    await expect(as(db, A.owner, (run) => update(run, B.session, present(B)))).rejects.toThrow(/tidak ditemukan/);
  });

  it("pengguna nonaktif dan yang belum login ditolak", async () => {
    await expect(as(db, A.inactive, (run) => save(run, [present(A)]))).rejects.toThrow();
    await expect(as(db, null, (run) => save(run, [present(A)]))).rejects.toThrow(/permission denied/);
    await expect(as(db, null, (run) => update(run, A.session, present(A)))).rejects.toThrow(/permission denied/);
  });

  it("bulan yang sudah tutup buku ditolak", async () => {
    const closed = as(db, A.owner, async (run) => {
      await run("insert into public.monthly_closings (agency_id, month, closed_at) values ($1, '2026-11-01', now())", [A.agency]);
      await save(run, [present(A)]);
    });
    await expect(closed).rejects.toThrow(/tutup buku/);
    expect(await as(db, A.owner, (run) => countOn(run, "2026-11-03"))).toEqual([{ n: 0 }]);
  });
});
