/**
 * PostgreSQL asli yang jalan di dalam Node (PGlite), diisi migration yang sama dengan produksi.
 * Bagian Supabase yang ditiru hanya role dan auth.uid().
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
  officer: uuid(2, n, 2),
  inactive: uuid(2, n, 3),
  host: uuid(3, n, 1),
  secondHost: uuid(3, n, 2),
  account: uuid(4, n, 1),
  secondAccount: uuid(4, n, 2),
  session: uuid(5, n, 1),
  income: uuid(6, n, 1),
  salary: uuid(6, n, 2),
  salaryPaid: uuid(7, n, 2),
});
export type AgencyIds = ReturnType<typeof agencyIds>;
export const A = agencyIds(1);
export const B = agencyIds(2);
export const STRANGER = uuid(2, 9, 9);

const seed = (x: AgencyIds, name: string) => `
  insert into auth.users values ('${x.owner}'), ('${x.officer}'), ('${x.inactive}');
  insert into public.agencies (id, name) values ('${x.agency}', '${name}');
  insert into public.members (user_id, agency_id, name, role, status) values
    ('${x.owner}', '${x.agency}', 'Owner', 'owner', 'active'),
    ('${x.officer}', '${x.agency}', 'Officer', 'officer', 'active'),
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
  insert into public.exchange_rates values ('${x.agency}', '2026-10-01', 17900);
  insert into public.monthly_closings (agency_id, month, opening_balance) values ('${x.agency}', '2026-10-01', 100);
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
