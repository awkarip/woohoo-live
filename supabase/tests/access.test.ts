import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, asImport, B, createDatabase, STRANGER } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const TABLES = [
  "agencies",
  "agency_settings",
  "members",
  "hosts",
  "tiktok_accounts",
  "live_sessions",
  "live_session_accounts",
  "cash_categories",
  "cash_transactions",
  "exchange_rates",
  "monthly_closings",
  "audit_logs",
  "wallets",
  "wallet_transfers",
  "debts",
  "payroll_rules",
  "payslips",
  "session_reviews",
  "staff",
  "investors",
  "agents",
  "creators",
  "bonus_rules",
  "partner_slips",
  "backstage_results",
  "attendance_devices",
  "attendance_pins",
  "attendance_scans",
  "attendance_corrections",
  "attendance_schedules",
  "schedule_day_colors",
  "host_logins",
  "live_reports",
];
const DENIED = /permission denied|row-level security/;
const read = (user: string | null, sql: string) => as(db, user, (run) => run(sql));

describe("pemasangan", () => {
  it("RLS aktif di semua tabel, dan daftar di tes ini lengkap", async () => {
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
    );
    expect(rows.map((r) => r.relname).sort()).toEqual([...TABLES].sort());
    expect(rows.filter((r) => !r.relrowsecurity)).toEqual([]);
  });

  it("tabel berisi data kedua agensi, jadi tes baca di bawah ada artinya", async () => {
    for (const table of TABLES) {
      const column = table === "agencies" ? "id" : "agency_id";
      const { rows } = await db.query(`select distinct ${column} from public.${table}`);
      expect(rows.length, table).toBe(2);
    }
  });
});

describe("tanpa hak akses", () => {
  it.each(TABLES)("belum login ditolak membaca %s", async (table) => {
    await expect(read(null, `select * from public.${table}`)).rejects.toThrow(DENIED);
  });

  it("belum login ditolak memanggil function", async () => {
    await expect(read(null, `select public.opening_balance_for('${A.agency}', '2026-11-01')`)).rejects.toThrow(DENIED);
  });

  it.each(TABLES)("pengguna nonaktif dan akun tanpa agensi tidak melihat isi %s", async (table) => {
    expect(await read(A.inactive, `select * from public.${table}`)).toEqual([]);
    expect(await read(STRANGER, `select * from public.${table}`)).toEqual([]);
  });

  it("semua akses hilang saat agensi dinonaktifkan", async () => {
    await db.exec(`update public.agencies set status = 'inactive' where id = '${A.agency}'`);
    try {
      expect(await read(A.owner, "select * from public.hosts")).toEqual([]);
    } finally {
      await db.exec(`update public.agencies set status = 'active' where id = '${A.agency}'`);
    }
  });
});

describe("pemisahan agensi", () => {
  it.each(TABLES)("owner hanya membaca %s milik agensinya", async (table) => {
    const column = table === "agencies" ? "id" : "agency_id";
    const rows = await read(A.owner, `select distinct ${column} as agency from public.${table}`);
    expect(rows).toEqual([{ agency: A.agency }]);
  });

  it.each([
    ["host", `update public.hosts set name = 'X' where id = '${B.host}' returning id`],
    ["akun", `update public.tiktok_accounts set username = 'x' where id = '${B.account}' returning id`],
    ["sesi", `update public.live_sessions set note = 'X' where id = '${B.session}' returning id`],
    ["hasil sesi", `update public.live_session_accounts set coins = 1 where session_id = '${B.session}' returning id`],
    ["hapus hasil sesi", `delete from public.live_session_accounts where session_id = '${B.session}' returning id`],
    ["kas", `update public.cash_transactions set amount = 1 where agency_id = '${B.agency}' returning id`],
    ["kategori", `update public.cash_categories set name = 'X' where id = '${B.income}' returning id`],
    ["kurs", `update public.exchange_rates set usd_rate = 1 where agency_id = '${B.agency}' returning month`],
    ["saldo", `update public.monthly_closings set opening_balance = 1 where agency_id = '${B.agency}' returning month`],
    ["anggota", `update public.members set status = 'inactive' where user_id = '${B.manager}' returning user_id`],
  ])("owner tidak bisa mengubah %s agensi lain", async (_, sql) => {
    expect(await read(A.owner, sql)).toEqual([]);
  });

  it.each([
    ["host", `insert into public.hosts (agency_id, name) values ('${B.agency}', 'X')`],
    ["akun", `insert into public.tiktok_accounts (agency_id, username) values ('${B.agency}', 'x')`],
    ["sesi", `insert into public.live_sessions (agency_id, session_date, host_id, status) values ('${B.agency}', '2026-11-03', '${B.host}', 'LIBUR')`],
    ["hasil sesi", `insert into public.live_session_accounts (agency_id, session_id, slot) values ('${B.agency}', '${B.session}', 2)`],
    ["kategori", `insert into public.cash_categories (agency_id, name, type) values ('${B.agency}', 'X', 'income')`],
    ["kurs", `insert into public.exchange_rates (agency_id, month, usd_rate) values ('${B.agency}', '2026-11-01', 1)`],
    ["saldo", `insert into public.monthly_closings (agency_id, month) values ('${B.agency}', '2026-11-01')`],
  ])("owner tidak bisa menambah %s ke agensi lain", async (_, sql) => {
    await expect(read(A.owner, sql)).rejects.toThrow(DENIED);
  });

  it("owner tidak bisa menambah kas ke agensi lain", async () => {
    const sql = `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount)
      values ('${B.agency}', '2026-11-03', 'X', '${B.income}', 1)`;
    await expect(read(A.owner, sql)).rejects.toThrow();
  });

  it("data sendiri tidak bisa menunjuk host atau akun agensi lain", async () => {
    const session = `insert into public.live_sessions (agency_id, session_date, host_id, status)
      values ('${A.agency}', '2026-11-03', '${B.host}', 'LIBUR')`;
    const account = `update public.live_session_accounts set account_id = '${B.account}' where session_id = '${A.session}'`;
    await expect(read(A.owner, session)).rejects.toThrow(/foreign key/);
    await expect(read(A.owner, account)).rejects.toThrow(/foreign key/);
  });

  it("function laporan tidak membocorkan agensi lain", async () => {
    const [balance] = await read(A.owner, `select public.opening_balance_for('${B.agency}', '2026-11-01') as value`);
    expect(balance).toEqual({ value: null });
    expect(await read(A.owner, `select * from public.last_sessions_before('${B.agency}', '2027-01-01')`)).toEqual([]);
  });
});

describe("manager", () => {
  it("bisa mengerjakan tugas hariannya", async () => {
    const counts = await as(db, A.manager, async (run) => {
      await run(`insert into public.hosts (agency_id, name) values ('${A.agency}', 'CITRA')`);
      await run(`update public.tiktok_accounts set status = 'NONAKTIF' where id = '${A.account}'`);
      await run(
        `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount)
         values ('${A.agency}', '2026-11-03', 'Setoran', '${A.income}', 100)`,
      );
      return run("select (select count(*)::int from public.hosts) hosts, (select count(*)::int from public.exchange_rates) rates");
    });
    expect(counts).toEqual([{ hosts: 3, rates: 1 }]);
  });

  it("bisa mengisi catatan host, akun, dan kas", async () => {
    const notes = await as(db, A.manager, async (run) => {
      await run(`update public.hosts set note = 'n1' where id = '${A.host}'`);
      await run(`update public.tiktok_accounts set note = 'n2' where id = '${A.account}'`);
      await run("update public.cash_transactions set note = 'n3' where description = 'Setoran'");
      return run(`select (select note from public.hosts where id = '${A.host}') host,
        (select note from public.tiktok_accounts where id = '${A.account}') account, (select note from public.cash_transactions) cash`);
    });
    expect(notes).toEqual([{ host: "n1", account: "n2", cash: "n3" }]);
  });

  it("tidak melihat kategori, transaksi, saldo, atau log yang memuat gaji", async () => {
    expect(await read(A.manager, "select name from public.cash_categories")).toEqual([{ name: "Pendapatan Koin" }]);
    expect(await read(A.manager, "select description from public.cash_transactions")).toEqual([{ description: "Setoran" }]);
    expect(await read(A.manager, "select sum(amount)::int as total from public.cash_transactions")).toEqual([{ total: 5000 }]);
    expect(await read(A.manager, "select * from public.monthly_closings")).toEqual([]);
    expect(await read(A.manager, "select * from public.audit_logs")).toEqual([]);
    expect(await read(A.manager, `select public.opening_balance_for('${A.agency}', '2026-11-01') as value`)).toEqual([{ value: null }]);
  });

  it("tidak bisa menulis gaji atau menyamarkan kas menjadi gaji", async () => {
    const insert = `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount)
      values ('${A.agency}', '2026-11-03', 'Gaji', '${A.salary}', 1)`;
    const move = `update public.cash_transactions set category_id = '${A.salary}'`;
    const edit = `update public.cash_transactions set amount = 1 where id = '${A.salaryPaid}' returning id`;
    await expect(read(A.manager, insert)).rejects.toThrow();
    await expect(read(A.manager, move)).rejects.toThrow();
    expect(await read(A.manager, edit)).toEqual([]);
  });

  it.each([
    ["kategori", `update public.cash_categories set is_sensitive = false returning id`],
    ["kurs", `update public.exchange_rates set usd_rate = 1 returning month`],
    ["saldo", `update public.monthly_closings set opening_balance = 1 returning month`],
    ["peran sendiri", `update public.members set role = 'owner' returning user_id`],
  ])("tidak bisa mengubah %s", async (_, sql) => {
    expect(await read(A.manager, sql)).toEqual([]);
  });

  it("hanya melihat dirinya di daftar anggota", async () => {
    expect(await read(A.manager, "select user_id from public.members")).toEqual([{ user_id: A.manager }]);
  });
});

describe("owner", () => {
  it("melihat gaji, saldo, dan semua anggota", async () => {
    expect(await read(A.owner, "select count(*)::int as n from public.cash_transactions")).toEqual([{ n: 2 }]);
    expect(await read(A.owner, "select count(*)::int as n from public.members")).toEqual([{ n: 5 }]);
  });

  it("bisa menonaktifkan manager, tapi tidak mengubah dirinya sendiri", async () => {
    const sql = (user: string) => `update public.members set status = 'inactive' where user_id = '${user}' returning user_id`;
    expect(await read(A.owner, sql(A.manager))).toHaveLength(1);
    expect(await read(A.owner, sql(A.owner))).toEqual([]);
  });

  it.each([
    ["memindah anggota ke agensi lain", `update public.members set agency_id = '${B.agency}' where user_id = '${A.manager}'`],
    ["menambah anggota sendiri", `insert into public.members (user_id, agency_id, name, role) values ('${STRANGER}', '${A.agency}', 'X', 'owner')`],
    ["memindah host ke agensi lain", `update public.hosts set agency_id = '${B.agency}'`],
    ["mengganti kode", "update public.hosts set code = 'H99'"],
    ["menghapus host", "delete from public.hosts"],
    ["menghapus sesi", "delete from public.live_sessions"],
    ["menghapus kas", "delete from public.cash_transactions"],
    ["mengubah log", "update public.audit_logs set action = 'DELETE'"],
    ["menulis log", `insert into public.audit_logs (agency_id, table_name, action) values ('${A.agency}', 'x', 'INSERT')`],
    ["membuat agensi", "insert into public.agencies (name) values ('X')"],
    ["melewati pemeriksaan data lama", "update public.live_sessions set needs_review = true"],
    ["membaca penghitung kode", "select * from private.code_counters"],
  ])("ditolak %s", async (_, sql) => {
    await expect(read(A.owner, sql)).rejects.toThrow(DENIED);
  });
});

it("script impor juga tidak bisa mengubah log", async () => {
  await expect(asImport(db, (run) => run("delete from public.audit_logs"))).rejects.toThrow(DENIED);
});
