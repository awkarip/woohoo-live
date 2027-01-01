/**
 * PostgreSQL asli yang jalan di dalam Node (PGlite), diisi migration yang sama dengan produksi.
 * Bagian Supabase yang ditiru hanya role, auth.uid(), dan tabel Storage.
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite, type Transaction } from "@electric-sql/pglite";

const MIGRATIONS = fileURLToPath(new URL("../migrations/", import.meta.url));

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
  $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
  $$;
  grant usage on schema storage to anon, authenticated, service_role;
  grant all on storage.objects to anon, authenticated, service_role;
  grant usage on schema auth to anon, authenticated, service_role;
  -- Supabase memberi izin penuh secara bawaan. Migration harus mencabutnya sendiri.
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

const uuid = (kind: number, agency: number, n = 0) =>
  `00000000-0000-4000-8000-${String(kind).padStart(4, "0")}${String(agency).padStart(4, "0")}${String(n).padStart(4, "0")}`;

/** ID tetap untuk dua agensi palsu. `other` dipakai untuk mencoba menerobos. */
const agencyIds = (n: number) => ({
  agency: uuid(1, n),
  owner: uuid(2, n, 1),
  manager: uuid(2, n, 2),
  inactive: uuid(2, n, 3),
  hostUser: uuid(2, n, 4),
  talentManager: uuid(2, n, 5),
  production: uuid(2, n, 6),
  report: uuid(15, n, 1),
  host: uuid(3, n, 1),
  secondHost: uuid(3, n, 2),
  account: uuid(4, n, 1),
  secondAccount: uuid(4, n, 2),
  session: uuid(5, n, 1),
  income: uuid(6, n, 1),
  salary: uuid(6, n, 2),
  salaryPaid: uuid(7, n, 2),
  bank: uuid(8, n, 1),
  transfer: uuid(9, n, 1),
  debt: uuid(10, n, 1),
  staff: uuid(11, n, 1),
  investor: uuid(12, n, 1),
  agent: uuid(13, n, 1),
  creator: uuid(14, n, 1),
});
export type AgencyIds = ReturnType<typeof agencyIds>;
export const A = agencyIds(1);
export const B = agencyIds(2);
export const STRANGER = uuid(2, 9, 9);

const seed = (x: AgencyIds, name: string) => `
  insert into auth.users values ('${x.owner}'), ('${x.manager}'), ('${x.inactive}'), ('${x.hostUser}'), ('${x.talentManager}'), ('${x.production}');
  insert into public.agencies (id, name) values ('${x.agency}', '${name}');
  insert into public.agency_settings (agency_id, address) values ('${x.agency}', 'Jl. Contoh');
  insert into public.members (user_id, agency_id, name, role, status) values
    ('${x.owner}', '${x.agency}', 'Owner', 'owner', 'active'),
    ('${x.manager}', '${x.agency}', 'Manager', 'manager', 'active'),
    ('${x.talentManager}', '${x.agency}', 'Talent', 'talent_manager', 'active'),
    ('${x.production}', '${x.agency}', 'Produksi', 'production', 'active'),
    ('${x.inactive}', '${x.agency}', 'Mantan', 'owner', 'inactive');
  insert into public.hosts (id, agency_id, name) values
    ('${x.host}', '${x.agency}', 'ALYA'), ('${x.secondHost}', '${x.agency}', 'BUNGA');
  insert into public.tiktok_accounts (id, agency_id, username) values
    ('${x.account}', '${x.agency}', 'alya.live'), ('${x.secondAccount}', '${x.agency}', 'bunga_game');
  insert into public.live_sessions (id, agency_id, session_date, host_id, status, schedule_min, check_in_min)
    values ('${x.session}', '${x.agency}', '2026-11-02', '${x.host}', 'HADIR', 360, 370);
  insert into public.live_session_accounts (agency_id, session_id, slot, account_id, duration_min, coins, usd)
    values ('${x.agency}', '${x.session}', 1, '${x.account}', 480, 1000, 4);
  insert into public.cash_categories (id, agency_id, name, type, is_sensitive) values
    ('${x.income}', '${x.agency}', 'Pendapatan Koin', 'income', false),
    ('${x.salary}', '${x.agency}', 'Biaya Gaji Host', 'expense', true);
  insert into public.cash_transactions (agency_id, transaction_date, description, category_id, type, amount)
    values ('${x.agency}', '2026-10-05', 'Setoran', '${x.income}', 'income', 5000);
  insert into public.cash_transactions (id, agency_id, transaction_date, description, category_id, type, amount)
    values ('${x.salaryPaid}', '${x.agency}', '2026-10-28', 'Gaji', '${x.salary}', 'expense', 2000);
  insert into public.exchange_rates values ('${x.agency}', '2026-10-01', 16500);
  insert into public.monthly_closings (agency_id, month, opening_balance) values ('${x.agency}', '2026-10-01', 100);
  insert into public.wallets (id, agency_id, name, type) values ('${x.bank}', '${x.agency}', 'Bank Contoh', 'bank');
  insert into public.wallet_transfers (id, agency_id, transfer_date, from_wallet_id, to_wallet_id, amount)
    select '${x.transfer}', agency_id, '2026-10-06', id, '${x.bank}', 40 from public.wallets
    where agency_id = '${x.agency}' and is_default;
  insert into public.debts (id, agency_id, kind, party, issue_date, amount)
    values ('${x.debt}', '${x.agency}', 'receivable', 'Brand Contoh', '2026-10-10', 300);
  insert into public.payroll_rules values ('${x.agency}', '{}');
  insert into public.payslips (agency_id, host_id, month) values ('${x.agency}', '${x.secondHost}', '2026-10-01');
  insert into public.session_reviews values ('${x.agency}', '${x.session}', 'approved');
  insert into public.staff (id, agency_id, name, pay_type, rate) values ('${x.staff}', '${x.agency}', 'WULAN', 'monthly', 700);
  insert into public.investors (id, agency_id, name) values ('${x.investor}', '${x.agency}', 'Investor Contoh');
  insert into public.agents (id, agency_id, name) values ('${x.agent}', '${x.agency}', 'Agen Contoh');
  insert into public.creators (id, agency_id, name, username, agent_id) values ('${x.creator}', '${x.agency}', 'MIRA', 'mira.luar', '${x.agent}');
  insert into public.bonus_rules (agency_id, rules) values ('${x.agency}', '{}');
  insert into public.backstage_results (agency_id, month, username, diamonds) values ('${x.agency}', '2026-09-01', 'mira.luar', 5);
  insert into public.partner_slips (agency_id, creator_id, month, diamonds) values ('${x.agency}', '${x.creator}', '2026-10-01', 5);
  insert into public.attendance_devices (agency_id, name, cloud_id) values ('${x.agency}', 'Mesin Contoh', 'CLOUD1');
  insert into public.attendance_pins (agency_id, pin, host_id, staff_id) values
    ('${x.agency}', '1', '${x.host}', null), ('${x.agency}', '2', null, '${x.staff}');
  insert into public.attendance_scans (agency_id, pin, scanned_at, source) values
    ('${x.agency}', '1', '2026-11-02 06:10', 'import'), ('${x.agency}', '2', '2026-11-02 09:00', 'import'),
    ('${x.agency}', '99', '2026-11-02 09:00', 'import');
  insert into public.attendance_corrections (agency_id, host_id, work_date, in_min, reason)
    values ('${x.agency}', '${x.host}', '2026-11-02', 365, 'Contoh');
  insert into public.attendance_schedules (agency_id, host_id, staff_id, work_date, start_min) values
    ('${x.agency}', '${x.host}', null, '2026-11-02', 360), ('${x.agency}', null, '${x.staff}', '2026-11-02', 540);
  insert into public.schedule_day_colors (agency_id, work_date, color) values ('${x.agency}', '2026-11-02', 'BIRU');
  insert into public.host_logins (user_id, agency_id, host_id) values ('${x.hostUser}', '${x.agency}', '${x.host}');
  insert into public.live_reports (id, agency_id, host_id, report_date, account_id, start_min, duration_min, peak_viewers, diamonds, usd, reward_pct, new_followers,
      photo_viewership, photo_rewards_top, photo_rewards_bottom) values
    ('${x.report}', '${x.agency}', '${x.secondHost}', '2026-11-03', '${x.secondAccount}', 420, 60, 1, 500, 2, 40, 0, 'a', 'b', 'c');
`;

/** Database dengan semua migration, tanpa isi. */
export async function createEmptyDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(MIGRATIONS + file, "utf8"));
  }
  return db;
}

/** Database berisi dua agensi palsu. */
export async function createDatabase(): Promise<PGlite> {
  const db = await createEmptyDatabase();
  await db.exec(seed(A, "Agensi A") + seed(B, "Agensi B") + `insert into auth.users values ('${STRANGER}');`);
  return db;
}

type Row = Record<string, unknown>;
export type Run = (sql: string, params?: unknown[]) => Promise<Row[]>;

const runner = (tx: Transaction): Run => async (sql, params) => (await tx.query<Row>(sql, params)).rows;

class Rollback extends Error {}

/**
 * Menjalankan `work` sebagai pengguna, lalu membatalkan semua perubahannya supaya tes tidak saling memengaruhi.
 * Aturan yang diperiksa di akhir transaksi ikut dijalankan.
 */
export async function as<T>(db: PGlite, user: string | null, work: (run: Run) => Promise<T>): Promise<T> {
  let result: { value: T } | undefined;
  try {
    await db.transaction(async (tx) => {
      const claims = user ? { sub: user, role: "authenticated" } : { role: "anon" };
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
      result = { value: await work(runner(tx)) };
      await tx.exec("set constraints all immediate");
      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
  if (!result) throw new Error("Tes tidak menghasilkan apa pun.");
  return result.value;
}

/** Seperti script impor: memakai service_role, tanpa pengguna. */
export async function asImport<T>(db: PGlite, work: (run: Run) => Promise<T>): Promise<T> {
  let result: { value: T } | undefined;
  try {
    await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      result = { value: await work(runner(tx)) };
      await tx.exec("set constraints all immediate");
      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
  if (!result) throw new Error("Tes tidak menghasilkan apa pun.");
  return result.value;
}
