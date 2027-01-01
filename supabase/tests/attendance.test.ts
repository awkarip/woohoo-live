import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { A, as, B, createDatabase, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const DENIED = /permission denied|row-level security/;
const KEY = "a".repeat(64);
const savePin = (run: Run, pin: string, host: string | null, staff: string | null = null, x = A) =>
  run("select public.save_attendance_pin($1, $2, $3, $4, null)", [x.agency, pin, host, staff]);
const correct = (run: Run, host: string | null, staff: string | null, date: string, inMin: number | null) =>
  run("select public.save_attendance_correction($1, $2, $3, $4, $5, null, 'Lupa scan')", [A.agency, host, staff, date, inMin]);

/** Webhook berjalan tanpa login, dan perubahannya dibatalkan lagi. */
const receive = (key: string, cloudId: string, scans: object[]) =>
  as(db, null, (run) => run("select public.receive_attendance_scans($1, $2, $3) as added", [key, cloudId, JSON.stringify(scans)]));
const recent = async () => (await db.query<{ at: string }>("select to_char(now() at time zone 'Asia/Jakarta' - interval '1 hour', 'YYYY-MM-DD HH24:MI') as at")).rows[0]?.at ?? "";

it("webhook hanya menerima kunci dan Cloud ID yang cocok", async () => {
  await db.query("update public.attendance_devices set webhook_key = $1 where agency_id = $2", [KEY, A.agency]);
  const scan = { pin: "5", at: await recent() };
  expect(await receive(KEY, "CLOUD1", [scan, scan, { pin: "5", at: "2020-01-01 08:00" }, { pin: "a'b", at: scan.at }])).toEqual([{ added: 1 }]);
  expect(await receive("b".repeat(64), "CLOUD1", [scan])).toEqual([{ added: null }]);
  expect(await receive(KEY, "LAIN", [scan])).toEqual([{ added: null }]);
  await db.query("update public.attendance_devices set status = 'NONAKTIF' where agency_id = $1", [A.agency]);
  expect(await receive(KEY, "CLOUD1", [scan])).toEqual([{ added: null }]);
  await db.query("update public.attendance_devices set status = 'AKTIF' where agency_id = $1", [A.agency]);
});

it("pengguna yang login tidak bisa memanggil webhook atau memalsukan sumbernya", async () => {
  await expect(as(db, A.owner, (run) => run("select public.receive_attendance_scans('x', 'y', '[]')"))).rejects.toThrow(DENIED);
  await expect(as(db, A.owner, (run) => run("insert into public.attendance_scans (agency_id, pin, scanned_at, source) values ($1, '5', '2026-11-03 08:00', 'webhook')", [A.agency]))).rejects.toThrow(DENIED);
});

it("scan asli tidak bisa diubah atau dihapus, termasuk oleh owner", async () => {
  await expect(as(db, A.owner, (run) => run("update public.attendance_scans set pin = '6'"))).rejects.toThrow(DENIED);
  await expect(as(db, A.owner, (run) => run("delete from public.attendance_scans"))).rejects.toThrow(DENIED);
});

it("manager hanya melihat absensi host, tanpa mesin", async () => {
  expect(await as(db, A.manager, (run) => run("select pin from public.attendance_pins"))).toEqual([{ pin: "1" }]);
  expect(await as(db, A.manager, (run) => run("select distinct pin from public.attendance_scans"))).toEqual([{ pin: "1" }]);
  expect(await as(db, A.manager, (run) => run("select id from public.attendance_devices"))).toEqual([]);
  expect((await as(db, A.owner, (run) => run("select distinct pin from public.attendance_scans"))).length).toBe(3);
});

it("manager tidak bisa mengatur PIN, memasukkan scan, atau mengoreksi karyawan", async () => {
  await expect(as(db, A.manager, (run) => savePin(run, "8", A.secondHost))).rejects.toThrow(DENIED);
  await expect(as(db, A.manager, (run) => run("insert into public.attendance_scans (agency_id, pin, scanned_at, source) values ($1, '1', '2026-11-03 08:00', 'import')", [A.agency]))).rejects.toThrow(DENIED);
  await expect(as(db, A.manager, (run) => correct(run, null, A.staff, "2026-11-04", 480))).rejects.toThrow(DENIED);
  expect(await as(db, A.manager, async (run) => {
    await correct(run, A.host, null, "2026-11-04", 480);
    return run("select in_min from public.attendance_corrections where work_date = '2026-11-04'");
  })).toEqual([{ in_min: 480 }]);
});

it("satu orang satu PIN, dan PIN bisa dilepas", async () => {
  await expect(as(db, A.owner, (run) => savePin(run, "8", A.host))).rejects.toThrow(/sudah punya PIN lain/);
  await expect(as(db, A.owner, (run) => savePin(run, "8", B.host))).rejects.toThrow(/foreign key/);
  await expect(as(db, A.owner, (run) => savePin(run, "8", B.host, null, B))).rejects.toThrow(/PIN lain|row-level/);
  expect(await as(db, A.owner, async (run) => {
    await savePin(run, "1", null);
    await savePin(run, "8", A.host);
    return run("select pin from public.attendance_pins where host_id = $1", [A.host]);
  })).toEqual([{ pin: "8" }]);
});

it("koreksi bisa diubah dan dihapus, kecuali di bulan yang sudah tutup buku", async () => {
  expect(await as(db, A.owner, async (run) => {
    await correct(run, A.host, null, "2026-11-04", 480);
    await correct(run, A.host, null, "2026-11-04", 490);
    const saved = await run("select in_min from public.attendance_corrections where work_date = '2026-11-04'");
    await correct(run, A.host, null, "2026-11-04", null);
    return [...saved, ...(await run("select in_min from public.attendance_corrections where work_date = '2026-11-04'"))];
  })).toEqual([{ in_min: 490 }]);
  await db.query("update public.monthly_closings set closed_at = now(), closing_balance = 0, net_profit = 0 where agency_id = $1", [A.agency]);
  await expect(as(db, A.owner, (run) => correct(run, A.host, null, "2026-10-04", 480))).rejects.toThrow(/tutup buku/);
});
