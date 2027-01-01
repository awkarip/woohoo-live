import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, B, createDatabase, STRANGER, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const DENIED = /permission denied|row-level security/;

describe("verifikasi sesi", () => {
  const review = (run: Run, result: string, x = A) =>
    run("select public.review_sessions($1, $2, $3, 'cek USD')", [x.agency, [x.session], result]);
  const results = (run: Run) => run("select result, note from public.session_reviews");
  const CHANGES: [string, string][] = [
    ["status sesi", `update public.live_sessions set check_in_min = 400 where id = '${A.session}'`],
    ["koin", `update public.live_session_accounts set coins = 5 where session_id = '${A.session}'`],
    ["akun yang dihapus", `delete from public.live_session_accounts where session_id = '${A.session}' and slot = 2`],
  ];

  it("owner menyetujui, lalu bisa mengubahnya menjadi ditolak", async () => {
    expect(await as(db, A.owner, async (run) => {
      await review(run, "rejected");
      return results(run);
    })).toEqual([{ result: "rejected", note: "cek USD" }]);
  });

  it.each(CHANGES)("perubahan %s oleh manager membuatnya harus diperiksa lagi", async (_, sql) => {
    await db.exec(
      `insert into public.live_session_accounts (agency_id, session_id, slot, account_id, duration_min)
       values ('${A.agency}', '${A.session}', 2, '${A.secondAccount}', 60);
       insert into public.session_reviews values ('${A.agency}', '${A.session}', 'approved')`,
    );
    try {
      expect(await as(db, A.manager, async (run) => {
        await run(sql);
        return results(run);
      })).toEqual([]);
    } finally {
      await db.exec(
        `delete from public.live_session_accounts where session_id = '${A.session}' and slot = 2;
         insert into public.session_reviews values ('${A.agency}', '${A.session}', 'approved')`,
      );
    }
  });

  it("menyimpan tanpa mengubah isi sesi tidak menghapus hasilnya", async () => {
    expect(await as(db, A.manager, async (run) => {
      await run(`update public.live_sessions set note = note where id = '${A.session}'`);
      return results(run);
    })).toHaveLength(1);
  });

  it("manager bisa membaca, tapi tidak bisa menyetujui atau menghapus", async () => {
    expect(await as(db, A.manager, results)).toHaveLength(1);
    await expect(as(db, A.manager, (run) => review(run, "approved"))).rejects.toThrow(DENIED);
    await expect(as(db, A.manager, (run) => run("delete from public.session_reviews"))).rejects.toThrow(DENIED);
  });

  it("owner tidak bisa memeriksa sesi agensi lain", async () => {
    await expect(as(db, A.owner, (run) => review(run, "approved", B))).rejects.toThrow(DENIED);
    const crossed = as(db, A.owner, (run) => run("select public.review_sessions($1, $2, 'approved', '')", [A.agency, [B.session]]));
    await expect(crossed).rejects.toThrow(/foreign key/);
  });

  it("ditolak di bulan yang sudah tutup buku", async () => {
    await expect(as(db, A.owner, async (run) => {
      await run("insert into public.monthly_closings (agency_id, month, closed_at) values ($1, '2026-11-01', now())", [A.agency]);
      return review(run, "rejected");
    })).rejects.toThrow(/tutup buku/);
  });
});

describe("tutup buku lewat aplikasi", () => {
  const close = (run: Run, month: string, x = A) => run("select public.close_month($1, $2)", [x.agency, `${month}-01`]);
  const reopen = (run: Run, month: string) => run("select public.reopen_month($1, $2)", [A.agency, `${month}-01`]);
  const isClosed = async (run: Run, month: string, x = A) =>
    (await run("select public.month_is_closed($1, $2) as value", [x.agency, `${month}-01`]))[0]?.value;

  it("membekukan saldo akhir dan laba, lalu mengunci bulannya", async () => {
    expect(await as(db, A.owner, async (run) => {
      await run("update public.cash_categories set in_profit_loss = false where id = $1", [A.salary]);
      await close(run, "2026-10");
      return run("select closing_balance::int, net_profit::int, opening_balance::int from public.monthly_closings where closed_at is not null");
    })).toEqual([{ closing_balance: 3100, net_profit: 5000, opening_balance: 100 }]);
    await expect(as(db, A.owner, async (run) => {
      await close(run, "2026-10");
      return run("update public.cash_transactions set amount = 1 where transaction_date = '2026-10-05'");
    })).rejects.toThrow(/tutup buku/);
  });

  it("menolak bulan yang belum selesai, melompati bulan, sebelum saldo awal, dan dua kali", async () => {
    const attempt = (...months: string[]) =>
      as(db, A.owner, async (run) => {
        for (const month of months) await close(run, month);
      });
    await expect(attempt("2099-01")).rejects.toThrow(/belum selesai/);
    await expect(attempt("2026-11")).rejects.toThrow(/Tutup dulu bulan 10\/2026/);
    await expect(attempt("2026-09")).rejects.toThrow(/Saldo awal/);
    await expect(attempt("2026-10", "2026-10")).rejects.toThrow(/sudah tutup buku/);
    await attempt("2026-10", "2026-11");
  });

  it("dibuka lagi mulai dari bulan terakhir", async () => {
    await expect(as(db, A.owner, async (run) => {
      await close(run, "2026-10");
      await close(run, "2026-11");
      return reopen(run, "2026-10");
    })).rejects.toThrow(/Buka dulu/);
    await expect(as(db, A.owner, (run) => reopen(run, "2026-10"))).rejects.toThrow(/belum tutup buku/);
    expect(await as(db, A.owner, async (run) => {
      await close(run, "2026-10");
      await reopen(run, "2026-10");
      await run("update public.cash_transactions set amount = 1 where transaction_date = '2026-10-05'");
      return run("select opening_balance::int, closing_balance, closed_at from public.monthly_closings");
    })).toEqual([{ opening_balance: 100, closing_balance: null, closed_at: null }]);
  });

  it("manager tidak bisa menutup atau membuka, tapi tahu bulannya terkunci", async () => {
    await expect(as(db, A.manager, (run) => close(run, "2026-10"))).rejects.toThrow();
    await db.exec(`update public.monthly_closings set closed_at = now() where agency_id = '${A.agency}'`);
    try {
      await expect(as(db, A.manager, (run) => reopen(run, "2026-10"))).rejects.toThrow();
      expect(await as(db, A.manager, (run) => isClosed(run, "2026-10"))).toBe(true);
      expect(await as(db, A.manager, (run) => isClosed(run, "2026-11"))).toBe(false);
      expect(await as(db, B.owner, (run) => isClosed(run, "2026-10"))).toBe(false);
      expect(await as(db, STRANGER, (run) => isClosed(run, "2026-10"))).toBe(false);
    } finally {
      await db.exec(`update public.monthly_closings set closed_at = null where agency_id = '${A.agency}'`);
    }
  });

  it("owner tidak bisa menutup buku agensi lain", async () => {
    await expect(as(db, A.owner, (run) => close(run, "2026-10", B))).rejects.toThrow();
  });
});
