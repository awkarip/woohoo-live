import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, B, createDatabase, type Run } from "./database";

let db: PGlite;
let today: string;
beforeAll(async () => {
  db = await createDatabase();
  const { rows } = await db.query<{ d: string }>("select ((now() at time zone 'Asia/Jakarta')::date)::text as d");
  today = rows[0]?.d ?? "";
}, 60_000);
afterAll(() => db.close());

const DENIED = /permission denied|row-level security/;
const folder = `${A.agency}/${A.host}`;
const input = (changes: object = {}) => ({
  report_date: today, account_id: A.account, start_min: 420, duration_min: 60, peak_viewers: 9, diamonds: 700, usd: 3, reward_pct: 40, new_followers: 1,
  violation: "", note: "", photo_viewership: `${folder}/1.jpg`, photo_rewards_top: `${folder}/2.jpg`, photo_rewards_bottom: `${folder}/3.jpg`, ...changes,
});
const submit = (run: Run, changes: object = {}, id: string | null = null) => run("select public.submit_live_report($1, $2)", [id, JSON.stringify(input(changes))]);
const review = (run: Run, id: string, result: string, session: object | null = null, sessionId: string | null = null, applied = 0) =>
  run("select public.review_live_report($1, $2, $3, $4, $5, $6)", [id, result, result === "rejected" ? "SS buram" : "", sessionId, session && JSON.stringify(session), applied]);
const live = (accounts: object[]) => ({ status: "HADIR", schedule_min: 420, check_in_min: 425, note: "", accounts });
const result = { slot: 1, account_id: A.secondAccount, duration_min: 60, coins: 500, usd: 2, violation: "" };

/** Pindah pengguna di dalam satu transaksi tes. */
const login = (run: Run, user: string) => run("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: user, role: "authenticated" })]);

describe("host", () => {
  it("tidak bisa membaca tabel apa pun selain laporannya sendiri", async () => {
    const { rows } = await db.query<{ relname: string }>("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'");
    for (const { relname } of rows) expect(await as(db, A.hostUser, (run) => run(`select * from public.${relname}`)), relname).toEqual([]);
    expect(await as(db, A.hostUser, async (run) => {
      await submit(run);
      return run("select host_id, status, diamonds::int from public.live_reports");
    })).toEqual([{ host_id: A.host, status: "pending", diamonds: 700 }]);
  });

  it("hanya menerima nama sendiri dan username akun agensinya", async () => {
    expect(await as(db, A.hostUser, (run) => run("select * from public.my_host_profile()"))).toEqual([{ agency_id: A.agency, host_id: A.host, host_name: "ALYA", agency_name: "Agensi A" }]);
    expect(await as(db, A.hostUser, (run) => run("select * from public.my_host_accounts()"))).toEqual([
      { id: A.account, username: "alya.live", is_last: true }, { id: A.secondAccount, username: "bunga_game", is_last: false },
    ]);
    expect(await as(db, A.owner, (run) => run("select * from public.my_host_profile()"))).toEqual([]);
  });

  it.each([
    ["mengubah status sendiri", "update public.live_reports set status = 'approved'"],
    ["menulis langsung", `insert into public.live_reports (agency_id, host_id) values ('${A.agency}', '${A.host}')`],
    ["menghapus laporan", "delete from public.live_reports"],
    ["mendaftarkan login", `insert into public.host_logins (user_id, agency_id, host_id) values ('${A.hostUser}', '${A.agency}', '${A.secondHost}')`],
    ["memindah login", `update public.host_logins set host_id = '${A.secondHost}'`],
    ["menambah data live", `insert into public.live_sessions (agency_id, session_date, host_id, status) values ('${A.agency}', '2026-11-09', '${A.host}', 'LIBUR')`],
  ])("ditolak %s", async (_, sql) => {
    await expect(as(db, A.hostUser, (run) => run(sql))).rejects.toThrow(DENIED);
  });

  it("tidak bisa menyetujui laporan, atau memakai fungsi tim", async () => {
    await expect(as(db, A.hostUser, (run) => review(run, A.report, "approved"))).rejects.toThrow(/tidak ditemukan/);
    await expect(as(db, A.hostUser, (run) => run(`select public.save_live_sessions('${A.agency}', '2026-11-09', $1)`, [JSON.stringify([{ host_id: A.host, ...live([result]) }])]))).rejects.toThrow(DENIED);
  });

  it.each([
    ["akun agensi lain", { account_id: B.account }, /Akun tidak ditemukan/],
    ["foto milik host lain", { photo_rewards_top: `${A.agency}/${A.secondHost}/1.jpg` }, /Foto tidak valid/],
    ["tanpa foto", { photo_rewards_top: null }, /null value/],
    ["tanggal lama", { report_date: "2026-01-01" }, /7 hari/],
  ])("ditolak mengirim %s", async (_, changes, message) => {
    await expect(as(db, A.hostUser, (run) => submit(run, changes))).rejects.toThrow(message);
  });

  it("laporan yang sama ditolak dua kali, dan yang belum ditolak tidak bisa diubah", async () => {
    await expect(as(db, A.hostUser, async (run) => { await submit(run); await submit(run); })).rejects.toThrow(/duplicate key/);
    await expect(as(db, A.hostUser, async (run) => {
      await submit(run);
      const [mine] = await run("select id from public.live_reports");
      await submit(run, { diamonds: 1 }, String(mine?.id));
    })).rejects.toThrow(/tidak bisa diubah/);
    await expect(as(db, A.hostUser, (run) => submit(run, {}, A.report))).rejects.toThrow(/tidak bisa diubah/);
  });

  it("langsung kehilangan akses saat host atau login-nya dinonaktifkan", async () => {
    for (const [off, on] of [
      [`update public.hosts set status = 'NONAKTIF' where id = '${A.host}'`, `update public.hosts set status = 'AKTIF' where id = '${A.host}'`],
      [`update public.host_logins set status = 'inactive' where host_id = '${A.host}'`, `update public.host_logins set status = 'active' where host_id = '${A.host}'`],
    ] as const) {
      await db.exec(off);
      try {
        await expect(as(db, A.hostUser, (run) => submit(run))).rejects.toThrow(/tidak bisa mengirim/);
      } finally {
        await db.exec(on);
      }
    }
  });

  it("foto hanya masuk ke foldernya sendiri dan tidak bisa membuka foto siapa pun", async () => {
    const add = (path: string) => `insert into storage.objects (bucket_id, name) values ('live-reports', '${path}')`;
    expect(await as(db, A.hostUser, async (run) => {
      await run(add(`${folder}/1.jpg`));
      return run("select name from storage.objects");
    })).toEqual([]);
    await expect(as(db, A.hostUser, (run) => run(add(`${A.agency}/${A.secondHost}/1.jpg`)))).rejects.toThrow(DENIED);
    await expect(as(db, A.hostUser, (run) => run(add(`${B.agency}/${A.host}/1.jpg`)))).rejects.toThrow(DENIED);
  });
});

describe("pemeriksaan", () => {
  it("menyetujui mengisi Input Live, lalu laporan kedua memperbarui sesi yang sama", async () => {
    expect(await as(db, A.manager, async (run) => {
      await review(run, A.report, "approved", live([result]));
      return run("select r.status, s.host_id, a.coins::int from public.live_reports r join public.live_sessions s on s.id = r.session_id join public.live_session_accounts a on a.session_id = s.id");
    })).toEqual([{ status: "approved", host_id: A.secondHost, coins: 500 }]);

    expect(await as(db, A.owner, async (run) => {
      await login(run, A.hostUser);
      await submit(run);
      await submit(run, { start_min: 600 });
      await login(run, A.manager);
      const [first, second] = await run("select id from public.live_reports where host_id = $1 order by start_min", [A.host]);
      await review(run, String(first?.id), "approved", live([{ ...result, account_id: A.account }]));
      const [session] = await run("select id from public.live_sessions where session_date = $1", [today]);
      await review(run, String(second?.id), "approved", live([{ ...result, account_id: A.account, coins: 900 }]), String(session?.id), 1);
      return run("select coins::int from public.live_session_accounts where session_id = $1", [session?.id]);
    })).toEqual([{ coins: 900 }]);
  });

  it("menolak butuh alasan, lalu host bisa memperbaiki tanpa mengirim ulang semua foto", async () => {
    await expect(as(db, A.manager, (run) => run("select public.review_live_report($1, 'rejected', ' ', null, null, 0)", [A.report]))).rejects.toThrow(/check constraint/);
    expect(await as(db, A.manager, async (run) => {
      await login(run, A.hostUser);
      await submit(run);
      const [mine] = await run("select id from public.live_reports");
      await login(run, A.manager);
      await review(run, String(mine?.id), "rejected");
      await login(run, A.hostUser);
      await submit(run, { diamonds: 800, photo_viewership: null, photo_rewards_top: `${folder}/9.jpg` }, String(mine?.id));
      return run("select status, review_note, diamonds::int, photo_viewership, photo_rewards_top from public.live_reports");
    })).toEqual([{ status: "pending", review_note: "", diamonds: 800, photo_viewership: `${folder}/1.jpg`, photo_rewards_top: `${folder}/9.jpg` }]);
  });

  it("menolak agensi lain, pemeriksaan kedua, sesi milik host lain, dan hitungan yang sudah basi", async () => {
    await expect(as(db, B.owner, (run) => review(run, A.report, "approved"))).rejects.toThrow(/tidak ditemukan/);
    await expect(as(db, A.owner, async (run) => { await review(run, A.report, "approved"); await review(run, A.report, "rejected"); })).rejects.toThrow(/sudah diperiksa/);
    await expect(as(db, A.owner, (run) => review(run, A.report, "approved", live([result]), A.session))).rejects.toThrow(/berubah/);
    await expect(as(db, A.owner, (run) => review(run, A.report, "approved", live([result]), null, 1))).rejects.toThrow(/baru saja disetujui/);
  });
});
