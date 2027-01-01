import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, asImport, B, createDatabase } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const DENIED = /permission denied|row-level security/;
const read = (user: string, sql: string) => as(db, user, (run) => run(sql));

/** Semua tabel yang berisi data menurut pengguna ini. */
async function visible(user: string): Promise<string[]> {
  const { rows } = await db.query<{ relname: string }>("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by relname");
  const names: string[] = [];
  for (const { relname } of rows) if ((await read(user, `select * from public.${relname} limit 1`)).length > 0) names.push(relname);
  return names;
}

const ATTENDANCE = ["agencies", "agency_settings", "attendance_corrections", "attendance_pins", "attendance_scans", "attendance_schedules", "hosts", "live_sessions", "members", "schedule_day_colors"];
const LIVE = [...ATTENDANCE, "exchange_rates", "live_reports", "live_session_accounts", "session_reviews", "tiktok_accounts"].sort();

const ADD_SESSION = `insert into public.live_sessions (agency_id, session_date, host_id, status) values ('${A.agency}', '2026-11-05', '${A.host}', 'LIBUR') returning id`;
const ADD_SCHEDULE = `insert into public.attendance_schedules (agency_id, host_id, work_date, start_min) values ('${A.agency}', '${A.host}', '2026-11-05', 360) returning work_date`;
const REJECT = `select public.review_live_report('${A.report}', 'rejected', 'Buram', null, null, 0)`;

describe("yang terlihat tiap role", () => {
  it("tim produksi hanya absensi host, tanpa koin dan kas", async () => {
    expect(await visible(A.production)).toEqual(ATTENDANCE);
    expect(await read(A.production, "select pin from public.attendance_pins")).toEqual([{ pin: "1" }]);
  });
  it("talent manager ditambah hasil live, tanpa kas", async () => {
    expect(await visible(A.talentManager)).toEqual(LIVE);
  });
  it("manager ditambah kas biasa dan nama rekening", async () => {
    expect(await visible(A.manager)).toEqual([...LIVE, "cash_categories", "cash_transactions", "wallets"].sort());
  });
});

describe("yang bisa diubah", () => {
  it("talent manager mengisi live, jadwal, dan memeriksa laporan", async () => {
    expect(await read(A.talentManager, ADD_SESSION)).toHaveLength(1);
    expect(await read(A.talentManager, ADD_SCHEDULE)).toHaveLength(1);
    expect(await as(db, A.talentManager, async (run) => {
      await run(REJECT);
      return run("select status from public.live_reports");
    })).toEqual([{ status: "rejected" }]);
  });

  it("talent manager tidak bisa menulis kas", async () => {
    await expect(read(A.talentManager, `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount)
      values ('${A.agency}', '2026-11-03', 'X', '${A.income}', 1)`)).rejects.toThrow();
  });

  it("tim produksi tidak bisa mengubah apa pun", async () => {
    await expect(read(A.production, ADD_SESSION)).rejects.toThrow(DENIED);
    await expect(read(A.production, ADD_SCHEDULE)).rejects.toThrow(DENIED);
    await expect(read(A.production, REJECT)).rejects.toThrow(/tidak ditemukan/);
    await expect(read(A.production, `insert into public.hosts (agency_id, name) values ('${A.agency}', 'X')`)).rejects.toThrow(DENIED);
    await expect(read(A.production, `insert into public.schedule_day_colors (agency_id, work_date, color) values ('${A.agency}', '2026-11-05', 'BIRU')`)).rejects.toThrow(DENIED);
    for (const sql of [
      "update public.hosts set note = 'x' returning id",
      "update public.live_sessions set note = 'x' returning id",
      "update public.attendance_schedules set start_min = 1 returning work_date",
      "delete from public.attendance_schedules returning work_date",
      "update public.attendance_corrections set in_min = 1 returning work_date",
      "delete from public.attendance_corrections returning work_date",
    ]) expect(await read(A.production, sql), sql).toEqual([]);
  });

  it.each([["manager", A.manager], ["talent manager", A.talentManager], ["tim produksi", A.production]])("%s tidak bisa menaikkan rolenya atau mengubah login host", async (_, user) => {
    expect(await read(user, "update public.members set role = 'owner' returning user_id")).toEqual([]);
    expect(await read(user, "update public.host_logins set status = 'inactive' returning user_id")).toEqual([]);
  });
});

describe("akun", () => {
  it("owner mengganti role dan menonaktifkan login host, hanya di agensinya", async () => {
    expect(await read(A.owner, `update public.members set role = 'production' where user_id = '${A.manager}' returning role`)).toEqual([{ role: "production" }]);
    expect(await read(A.owner, "update public.host_logins set status = 'inactive' returning user_id")).toEqual([{ user_id: A.hostUser }]);
    await expect(read(A.owner, `update public.host_logins set host_id = '${A.secondHost}'`)).rejects.toThrow(DENIED);
  });
  it("owner tidak bisa memakai role yang tidak dikenal", async () => {
    await expect(read(A.owner, `update public.members set role = 'officer' where user_id = '${A.manager}'`)).rejects.toThrow(/members_role_check/);
  });
  it("server tidak bisa memasangkan login ke host agensi lain", async () => {
    await expect(asImport(db, (run) => run(`insert into public.host_logins (user_id, agency_id, host_id) values ('${A.production}', '${A.agency}', '${B.host}')`))).rejects.toThrow(/foreign key/);
  });
});
