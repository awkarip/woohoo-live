import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, B, createDatabase, STRANGER, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const OWN = "select work_date::text, start_min, mark from public.my_schedule('2026-11-01', '2026-11-30')";
const link = (run: Run, user: string, staff: string) => run(`update public.members set staff_id = '${staff}' where user_id = '${user}' returning user_id`);
const login = (run: Run, user: string) => run("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: user, role: "authenticated" })]);

describe("jadwal sendiri", () => {
  it("host hanya mendapat jadwalnya sendiri, dan tabelnya tetap tertutup", async () => {
    expect(await as(db, A.hostUser, (run) => run(OWN))).toEqual([{ work_date: "2026-11-02", start_min: 360, mark: null }]);
    expect(await as(db, A.hostUser, (run) => run("select id from public.attendance_schedules"))).toEqual([]);
  });

  it("karyawan mendapat jadwalnya setelah akunnya disambungkan owner", async () => {
    const rows = await as(db, A.owner, async (run) => {
      await login(run, A.production);
      const before = await run(OWN);
      await login(run, A.owner);
      await link(run, A.production, A.staff);
      await login(run, A.production);
      return [before, await run(OWN), await run("select id from public.attendance_schedules where staff_id is not null")];
    });
    expect(rows).toEqual([[], [{ work_date: "2026-11-02", start_min: 540, mark: null }], []]);
  });

  it("akun nonaktif, orang lain, dan yang belum login tidak mendapat apa pun", async () => {
    expect(await as(db, A.inactive, (run) => run(OWN))).toEqual([]);
    expect(await as(db, STRANGER, (run) => run(OWN))).toEqual([]);
  });

  it("karyawan nonaktif tidak lagi melihat jadwalnya", async () => {
    const rows = await as(db, A.owner, async (run) => {
      await link(run, A.production, A.staff);
      await run(`update public.staff set status = 'NONAKTIF' where id = '${A.staff}'`);
      await login(run, A.production);
      return run(OWN);
    });
    expect(rows).toEqual([]);
  });
});

describe("menyambungkan akun", () => {
  it("hanya owner, dan tidak ke karyawan agensi lain", async () => {
    expect(await as(db, A.production, (run) => link(run, A.production, A.staff))).toEqual([]);
    await expect(as(db, A.owner, (run) => link(run, A.production, B.staff))).rejects.toThrow(/foreign key/);
  });

  it("satu karyawan hanya untuk satu akun", async () => {
    await expect(as(db, A.owner, async (run) => {
      await link(run, A.production, A.staff);
      await link(run, A.manager, A.staff);
    })).rejects.toThrow(/members_staff_key/);
  });
});
