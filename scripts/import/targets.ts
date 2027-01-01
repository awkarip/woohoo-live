/** Dua tujuan impor: database sementara di memori, dan proyek Supabase. */
import { PGlite } from "@electric-sql/pglite";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { fetchAll } from "../../src/data/supabase/fetch-all";
import * as rows from "../../src/data/supabase/rows";
import { createEmptyDatabase } from "../../supabase/tests/database";
import type { ImportData } from "./convert";
import type { Snapshot } from "./reconcile";

export interface ImportTarget {
  /** Hasilnya jumlah baris baru per tabel. */
  save(data: ImportData): Promise<Record<string, number>>;
  read(): Promise<Snapshot>;
  close(): Promise<void>;
}

const counts = z.record(z.string(), z.number());
const rateRow = z.object({ month: z.string(), usd_rate: z.number() });
const openingRow = z.object({ month: z.string(), opening_balance: z.number().nullable() });

type TableReader = (table: string, columns: string) => Promise<unknown[]>;

/** Baris diperiksa memakai skema yang sama dengan aplikasi. */
async function readSnapshot(read: TableReader): Promise<Snapshot> {
  const [hosts, accounts, categories, sessions, cash, rates, closings] = await Promise.all([
    read("hosts", rows.HOST_COLUMNS),
    read("tiktok_accounts", rows.ACCOUNT_COLUMNS),
    read("cash_categories", rows.CATEGORY_COLUMNS),
    read("live_sessions", rows.SESSION_COLUMNS),
    read("cash_transactions", rows.CASH_COLUMNS),
    read("exchange_rates", "month, usd_rate"),
    read("monthly_closings", "month, opening_balance"),
  ]);
  const [opening] = z
    .array(openingRow)
    .parse(closings)
    .flatMap((c) => (c.opening_balance === null ? [] : [{ month: c.month.slice(0, 7), amount: c.opening_balance }]))
    .sort((a, b) => a.month.localeCompare(b.month));
  return {
    hosts: z.array(rows.hostRow).parse(hosts),
    accounts: z.array(rows.accountRow).parse(accounts),
    categories: z.array(rows.categoryRow).parse(categories),
    sessions: z.array(rows.sessionRow).parse(sessions),
    cash: z.array(rows.cashRow).parse(cash),
    rates: z.array(rateRow).parse(rates).map((r) => ({ month: r.month.slice(0, 7), rate: r.usd_rate })),
    opening: opening ?? null,
  };
}

/** PostgreSQL di memori dengan migration yang sama. Isinya hilang begitu perintah selesai. */
export async function openMemoryTarget(existing?: PGlite): Promise<ImportTarget & { db: PGlite }> {
  const db = existing ?? (await createEmptyDatabase());
  const created = await db.query<{ id: string }>("insert into public.agencies (name) values ('Uji impor') returning id");
  const agencyId = created.rows[0]?.id;

  const read: TableReader = async (table) => {
    // Tabel anak dilampirkan supaya bentuknya sama dengan jawaban Supabase.
    const nested =
      table === "live_sessions"
        ? `|| jsonb_build_object('live_session_accounts', coalesce(
             (select jsonb_agg(to_jsonb(a)) from public.live_session_accounts a where a.session_id = t.id), '[]'),
             'session_reviews', (select to_jsonb(r) from public.session_reviews r where r.session_id = t.id))`
        : "";
    const result = await db.query<{ row: unknown }>(`select to_jsonb(t) ${nested} as row from public.${table} t where agency_id = $1`, [agencyId]);
    return result.rows.map((r) => r.row);
  };
  return {
    db,
    save: (data) =>
      db.transaction(async (tx) => {
        await tx.exec("set local role service_role");
        const result = await tx.query<{ added: unknown }>("select public.import_agency_data($1, $2) as added", [agencyId, JSON.stringify(data)]);
        return counts.parse(result.rows[0]?.added);
      }),
    read: () => readSnapshot(read),
    close: () => db.close(),
  };
}

export async function openSupabaseTarget(url: string, secretKey: string, agencyName: string): Promise<ImportTarget> {
  const client = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.from("agencies").select("id").eq("name", agencyName);
  if (error) throw new Error(`Gagal membaca agensi: ${error.message}`);
  const agencyId = z.array(z.object({ id: z.string() })).parse(data);
  if (agencyId.length !== 1) throw new Error(`Harus ada tepat satu agensi bernama "${agencyName}", ditemukan ${agencyId.length}.`);
  const id = agencyId[0]?.id;

  const read: TableReader = (table, columns) => {
    const order = table === "exchange_rates" || table === "monthly_closings" ? "month" : "id";
    return fetchAll(table, (from, to) =>
      client.from(table).select(columns, { count: "exact" }).eq("agency_id", id).order(order).range(from, to),
    );
  };
  return {
    async save(content) {
      const result = await client.rpc("import_agency_data", { p_agency_id: id, p_data: content });
      if (result.error) throw new Error(`Impor dibatalkan, tidak ada yang masuk: ${result.error.message}`);
      return counts.parse(result.data);
    },
    read: () => readSnapshot(read),
    close: async () => undefined,
  };
}
