import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, asImport, createDatabase, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const addSession = async (run: Run, status: string | null, checkIn: number | null = null) => {
  const [row] = await run(
    `insert into public.live_sessions (agency_id, session_date, host_id, status, check_in_min)
     values ($1, '2026-11-03', $2, $3, $4) returning id, code`,
    [A.agency, A.host, status, checkIn],
  );
  return row as { id: string; code: string };
};
const addResult = (run: Run, sessionId: string, slot: number, accountId: string | null, duration: number | null, coins = 0) =>
  run(
    `insert into public.live_session_accounts (agency_id, session_id, slot, account_id, duration_min, coins)
     values ($1, $2, $3, $4, $5, $6)`,
    [A.agency, sessionId, slot, accountId, duration, coins],
  );

describe("sesi live", () => {
  it("menerima sesi hadir dengan dua akun, dan sesi libur", async () => {
    await as(db, A.manager, async (run) => {
      const { id } = await addSession(run, "HADIR", 370);
      await addResult(run, id, 1, A.account, 480, 1000);
      await addResult(run, id, 2, A.secondAccount, 60, 500);
    });
    await as(db, A.manager, (run) => addSession(run, "LIBUR"));
  });

  it.each<[string, RegExp, (run: Run) => Promise<unknown>]>([
    ["tanpa status", /pilih status/, (run) => addSession(run, null)],
    ["hadir tanpa jam masuk", /jam masuk/, (run) => addSession(run, "HADIR")],
    ["hadir tanpa akun", /pilih akun/, (run) => addSession(run, "HADIR", 370)],
    ["hadir tanpa durasi", /durasi/, async (run) => addResult(run, (await addSession(run, "HADIR", 370)).id, 1, A.account, null)],
    ["libur dengan koin", /tidak hadir/, async (run) => addResult(run, (await addSession(run, "LIBUR")).id, 1, A.account, null, 5)],
    ["hasil ditambahkan ke sesi yang jadi libur", /tidak hadir/, (run) => run(`update public.live_sessions set status = 'LIBUR', check_in_min = null where id = '${A.session}'`)],
    ["semua akun dihapus dari sesi hadir", /pilih akun/, (run) => run(`delete from public.live_session_accounts where session_id = '${A.session}'`)],
  ])("menolak %s", async (_, message, work) => {
    await expect(as(db, A.manager, work)).rejects.toThrow(message);
  });

  it("menolak dua sesi untuk host yang sama di satu tanggal", async () => {
    const twice = as(db, A.manager, async (run) => {
      await addSession(run, "LIBUR");
      await addSession(run, "SAKIT");
    });
    await expect(twice).rejects.toThrow(/duplicate key/);
  });

  it("menolak akun 1 dan akun 2 yang sama", async () => {
    const same = as(db, A.manager, (run) => addResult(run, A.session, 2, A.account, 60));
    await expect(same).rejects.toThrow(/duplicate key/);
  });
});

describe("impor data lama", () => {
  it("menerima data yang tidak lengkap apa adanya", async () => {
    const rows = await asImport(db, async (run) => {
      await run(
        `insert into public.live_sessions (agency_id, code, session_date, host_id, status, needs_review)
         values ($1, 'S0500', '2026-10-31', $2, null, true), ($1, 'S0501', '2026-10-30', $2, 'LIBUR', true)`,
        [A.agency, A.host],
      );
      await run(
        `insert into public.live_session_accounts (agency_id, session_id, slot, account_id, coins)
         select agency_id, id, 1, null, 70 from public.live_sessions where code = 'S0501' and agency_id = $1`,
        [A.agency],
      );
      return run("select code, needs_review from public.live_sessions where source_row is null and needs_review order by code");
    });
    expect(rows).toEqual([
      { code: "S0500", needs_review: true },
      { code: "S0501", needs_review: true },
    ]);
  });

  it("nomor berikutnya melanjutkan kode impor, dan kode lebih dari batas digit tidak terpotong", async () => {
    const codes = await asImport(db, async (run) => {
      await run("insert into public.hosts (agency_id, code, name) values ($1, 'H99', 'LAMA')", [A.agency]);
      return run("insert into public.hosts (agency_id, name) values ($1, 'BARU') returning code", [A.agency]);
    });
    expect(codes).toEqual([{ code: "H100" }]);
  });

  it("tipe kas lama yang berbeda dari kategorinya dipertahankan", async () => {
    const [row] = await asImport(db, (run) =>
      run(
        `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, type, amount)
         values ($1, '2026-10-23', 'Event', $2, 'income', 313) returning type`,
        [A.agency, A.salary],
      ),
    );
    expect(row).toEqual({ type: "income" });
  });
});

it("kode dimulai dari satu di tiap agensi", async () => {
  const { rows } = await db.query("select code, count(*)::int as n from public.hosts group by code order by code");
  expect(rows).toEqual([
    { code: "H01", n: 2 },
    { code: "H02", n: 2 },
  ]);
});

describe("kas dari pengguna", () => {
  const add = (run: Run, description: string, amount: number) =>
    run(
      `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount)
       values ($1, '2026-11-03', $2, $3, $4) returning type, code`,
      [A.agency, description, A.salary, amount],
    );

  it("tipe mengikuti kategori", async () => {
    expect(await as(db, A.owner, (run) => add(run, "Gaji", 10))).toEqual([{ type: "expense", code: "K0003" }]);
  });

  it("jenis yang salah bisa dibetulkan, tapi hanya mengikuti kategori", async () => {
    const { rows } = await db.query<{ id: string }>(
      `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, type, amount)
       values ($1, '2026-11-04', 'Event', $2, 'income', 313) returning id`,
      [A.agency, A.salary],
    );
    const old = rows[0]?.id;
    const update = (id: string | undefined, set: string) => as(db, A.owner, (run) => run(`update public.cash_transactions set ${set} where id = $1 returning type`, [id]));
    expect(await update(old, "note = 'catatan'")).toEqual([{ type: "income" }]);
    expect(await update(old, "type = 'expense'")).toEqual([{ type: "expense" }]);
    // Yang sudah benar tidak bisa dibalik.
    expect(await update(A.salaryPaid, "type = 'income'")).toEqual([{ type: "expense" }]);
    await db.query("delete from public.cash_transactions where id = $1", [old]);
  });

  it("menolak nominal nol dan keterangan kosong", async () => {
    await expect(as(db, A.owner, (run) => add(run, "Gaji", 0))).rejects.toThrow(/Nominal/);
    await expect(as(db, A.owner, (run) => add(run, " ", 10))).rejects.toThrow(/Keterangan/);
  });
});

describe("tutup buku", () => {
  const close = `insert into public.monthly_closings (agency_id, month, closed_at) values ('${A.agency}', '2026-11-01', now())`;
  const inClosedMonth = (sql: string) =>
    as(db, A.owner, async (run) => {
      await run(close);
      return run(sql);
    });

  it.each([
    ["menambah sesi", `insert into public.live_sessions (agency_id, session_date, host_id, status) values ('${A.agency}', '2026-11-30', '${A.host}', 'LIBUR')`],
    ["mengubah sesi", `update public.live_sessions set note = 'X' where id = '${A.session}'`],
    ["memindah sesi keluar", `update public.live_sessions set session_date = '2026-12-02' where id = '${A.session}'`],
    ["mengubah koin", `update public.live_session_accounts set coins = 1 where session_id = '${A.session}'`],
    ["menghapus hasil", `delete from public.live_session_accounts where session_id = '${A.session}'`],
    ["memindah kas masuk", `update public.cash_transactions set transaction_date = '2026-11-05'`],
    ["mengisi kurs", `insert into public.exchange_rates (agency_id, month, usd_rate) values ('${A.agency}', '2026-11-01', 1)`],
    ["mengubah saldo awal", `update public.monthly_closings set opening_balance = 1 where month = '2026-11-01'`],
  ])("menolak %s", async (_, sql) => {
    await expect(inClosedMonth(sql)).rejects.toThrow(/tutup buku/);
  });

  it("manager juga terkena, walau tidak bisa membaca status tutup buku", async () => {
    await db.exec(close);
    try {
      const edit = as(db, A.manager, (run) => run(`update public.live_sessions set note = 'X' where id = '${A.session}'`));
      await expect(edit).rejects.toThrow(/tutup buku/);
    } finally {
      await db.exec(`delete from public.monthly_closings where month = '2026-11-01'`);
    }
  });

  it("owner bisa membukanya lagi, dan tercatat di log", async () => {
    const logs = await as(db, A.owner, async (run) => {
      await run(close);
      await run("update public.monthly_closings set closed_at = null where month = '2026-11-01'");
      await run(`update public.live_sessions set note = 'X' where id = '${A.session}'`);
      return run("select action, actor_id from public.audit_logs where table_name = 'monthly_closings' and actor_id is not null order by id");
    });
    expect(logs).toEqual([
      { action: "INSERT", actor_id: A.owner },
      { action: "UPDATE", actor_id: A.owner },
    ]);
  });
});

describe("laporan", () => {
  it("saldo awal meneruskan bulan sebelumnya", async () => {
    const [row] = await as(db, A.owner, (run) =>
      run(
        `select public.opening_balance_for($1, '2026-09-01')::int as sebelum,
                public.opening_balance_for($1, '2026-10-01')::int as oktober,
                public.opening_balance_for($1, '2026-11-01')::int as november`,
        [A.agency],
      ),
    );
    expect(row).toEqual({ sebelum: null, oktober: 100, november: 3100 });
  });

  it("mengambil akun dan jadwal terakhir sebelum tanggal itu", async () => {
    const read = (date: string) =>
      as(db, A.manager, (run) => run("select account_id, schedule_min from public.last_sessions_before($1, $2)", [A.agency, date]));
    expect(await read("2026-11-03")).toEqual([{ account_id: A.account, schedule_min: 360 }]);
    expect(await read("2026-11-02")).toEqual([]);
  });
});

it("log mencatat pelaku serta data sebelum dan sesudah", async () => {
  const [log] = await as(db, A.owner, async (run) => {
    await run(`update public.hosts set name = 'ALYA BARU' where id = '${A.host}'`);
    return run("select actor_id, before_data ->> 'name' as before, after_data ->> 'name' as after from public.audit_logs order by id desc limit 1");
  });
  expect(log).toEqual({ actor_id: A.owner, before: "ALYA", after: "ALYA BARU" });
});

describe("host dan akun", () => {
  const addHost = (name: string) =>
    as(db, A.manager, (run) => run("insert into public.hosts (agency_id, name) values ($1, $2) returning code", [A.agency, name]));
  const addAccount = (username: string) =>
    as(db, A.manager, (run) =>
      run("insert into public.tiktok_accounts (agency_id, username) values ($1, $2) returning code", [A.agency, username]),
    );

  it("nama yang sama ditolak walau beda huruf besar", async () => {
    await expect(addHost("alya")).rejects.toThrow(/duplicate key/);
    await expect(addAccount("alya.live")).rejects.toThrow(/duplicate key/);
  });

  it("username harus huruf kecil tanpa spasi di pinggir", async () => {
    await expect(addAccount("Alya.Baru")).rejects.toThrow(/check constraint/);
    await expect(addAccount(" alya.baru")).rejects.toThrow(/check constraint/);
  });

  it("menonaktifkan host tidak menghapus riwayatnya", async () => {
    const rows = await as(db, A.manager, async (run) => {
      await run("update public.hosts set status = 'NONAKTIF' where id = $1", [A.host]);
      return run("select count(*)::int as n from public.live_sessions where host_id = $1", [A.host]);
    });
    expect(rows).toEqual([{ n: 1 }]);
  });
});
