import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { A, as, B, createDatabase, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const cell = (host_id: string, work_date: string, kind: string, start_min: number | null = null) => ({ host_id, work_date, kind, start_min });
const save = (run: Run, cells: object[], agency = A.agency) => run("select public.save_attendance_schedules($1, $2)", [agency, JSON.stringify(cells)]);
const list = (run: Run) => run("select work_date::text as date, start_min from public.attendance_schedules where host_id = $1 order by work_date", [A.secondHost]);

it("manager bisa mengisi, mengganti, dan mengosongkan jadwal", async () => {
  expect(await as(db, A.manager, async (run) => {
    await save(run, [cell(A.secondHost, "2026-11-09", "start", 540), cell(A.secondHost, "2026-11-10", "off"), cell(A.secondHost, "2026-11-11", "start", 0)]);
    await save(run, [cell(A.secondHost, "2026-11-09", "off"), cell(A.secondHost, "2026-11-10", "clear")]);
    return list(run);
  })).toEqual([{ date: "2026-11-09", start_min: null }, { date: "2026-11-11", start_min: 0 }]);
});

it("jadwal karyawan hanya untuk owner", async () => {
  const staff = [{ host_id: null, staff_id: A.staff, work_date: "2026-11-09", kind: "start", start_min: 540 }];
  await expect(as(db, A.manager, (run) => save(run, staff))).rejects.toThrow(/row-level security/);
  expect(await as(db, A.manager, (run) => run("select id from public.attendance_schedules where staff_id is not null"))).toEqual([]);
  expect(await as(db, A.owner, async (run) => {
    await save(run, staff);
    await save(run, [{ ...staff[0], start_min: 600 }]);
    return run("select start_min from public.attendance_schedules where staff_id = $1 and work_date = '2026-11-09'", [A.staff]);
  })).toEqual([{ start_min: 600 }]);
});

it("jam pulang butuh jam masuk, dan ikut terhapus saat jadi libur", async () => {
  const shift = { ...cell(A.secondHost, "2026-11-09", "start", 1320), end_min: 360 };
  const read = (run: Run) => run("select start_min, end_min from public.attendance_schedules where host_id = $1", [A.secondHost]);
  expect(await as(db, A.manager, async (run) => {
    await save(run, [shift]);
    const before = await read(run);
    await save(run, [{ ...shift, kind: "off" }]);
    return [...before, ...(await read(run))];
  })).toEqual([{ start_min: 1320, end_min: 360 }, { start_min: null, end_min: null }]);
  await expect(as(db, A.owner, (run) => save(run, [{ ...shift, start_min: null }]))).rejects.toThrow(/check constraint/);
});

it("status mempertahankan jam, dan dihapus tanpa menjadikannya libur", async () => {
  const rows = (run: Run) => run("select work_date::text as date, start_min, mark from public.attendance_schedules where host_id = $1 order by work_date", [A.secondHost]);
  const mark = (date: string, value: string) => ({ ...cell(A.secondHost, date, "mark"), mark: value });
  expect(await as(db, A.manager, async (run) => {
    await save(run, [cell(A.secondHost, "2026-11-09", "start", 540)]);
    await save(run, [mark("2026-11-09", "CUTI"), mark("2026-11-10", "SAKIT")]);
    const before = await rows(run);
    await save(run, [cell(A.secondHost, "2026-11-09", "unmark"), cell(A.secondHost, "2026-11-10", "unmark"), cell(A.secondHost, "2026-11-11", "unmark")]);
    return [...before, ...(await rows(run))];
  })).toEqual([
    { date: "2026-11-09", start_min: 540, mark: "CUTI" },
    { date: "2026-11-10", start_min: null, mark: "SAKIT" },
    { date: "2026-11-09", start_min: 540, mark: null },
  ]);
  await expect(as(db, A.owner, (run) => save(run, [mark("2026-11-09", "BOLOS")]))).rejects.toThrow(/check constraint/);
});

it("satu kotak yang salah membatalkan semuanya", async () => {
  await expect(as(db, A.owner, (run) => save(run, [cell(A.secondHost, "2026-11-09", "start", 540), cell(A.secondHost, "2026-11-10", "start", 1440)]))).rejects.toThrow(/check constraint/);
});

it("tidak bisa menjadwalkan host atau agensi lain", async () => {
  await expect(as(db, A.owner, (run) => save(run, [cell(B.host, "2026-11-09", "start", 540)]))).rejects.toThrow(/foreign key/);
  await expect(as(db, A.owner, (run) => save(run, [cell(B.host, "2026-11-09", "start", 540)], B.agency))).rejects.toThrow(/row-level security/);
});

it("warna hari bisa dipilih, diganti, dan dikembalikan oleh anggota agensinya saja", async () => {
  const paint = (run: Run, dates: string[], color: string | null, agency = A.agency) => run("select public.save_schedule_day_colors($1, $2, $3)", [agency, dates, color]);
  expect(await as(db, A.manager, async (run) => {
    await paint(run, ["2026-11-09", "2026-11-10"], "MERAH");
    await paint(run, ["2026-11-10"], "KUNING");
    await paint(run, ["2026-11-02"], null);
    return run("select work_date::text as date, color from public.schedule_day_colors order by work_date");
  })).toEqual([{ date: "2026-11-09", color: "MERAH" }, { date: "2026-11-10", color: "KUNING" }]);
  await expect(as(db, A.owner, (run) => paint(run, ["2026-11-09"], "PINK"))).rejects.toThrow(/check constraint/);
  await expect(as(db, A.owner, (run) => paint(run, ["2026-11-09"], "MERAH", B.agency))).rejects.toThrow(/row-level security/);
});

it("bulan yang sudah tutup buku terkunci", async () => {
  await db.query("update public.monthly_closings set closed_at = now(), closing_balance = 0, net_profit = 0 where agency_id = $1", [A.agency]);
  await expect(as(db, A.owner, (run) => save(run, [cell(A.host, "2026-10-09", "start", 540)]))).rejects.toThrow(/tutup buku/);
});
