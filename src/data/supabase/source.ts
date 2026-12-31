/**
 * Data asli dari Supabase. RLS yang menentukan baris mana yang boleh dibaca.
 * Filter agency_id di sini hanya supaya query memakai indeks.
 */
import { z } from "zod";
import { monthOf, shiftMonth, todayInJakarta } from "@/domain/calendar";
import type { MonthlyRate } from "../source";
import { createDataClient } from "@/lib/supabase/server";
import type { DataSource } from "../source";
import type { Viewer } from "../viewer";
import { fetchAll } from "./fetch-all";
import * as rows from "./rows";
import { callSave, saveRow } from "./save-row";

const COUNT = { count: "exact" } as const;

/** Tanggal pertama bulan itu dan bulan berikutnya. */
const monthBounds = (month: string) => ({ start: `${month}-01`, end: `${shiftMonth(month, 1)}-01` });

async function listSessions(viewer: Viewer, start: string, end: string) {
  const supabase = await createDataClient();
  const data = await fetchAll("sesi", (from, to) =>
    supabase
      .from("live_sessions")
      .select(rows.SESSION_COLUMNS, COUNT)
      .eq("agency_id", viewer.agencyId)
      .gte("session_date", start)
      .lt("session_date", end)
      .order("session_date")
      .order("code")
      .range(from, to),
  );
  return z.array(rows.sessionRow).parse(data);
}

export const supabaseSource: DataSource = {
  async listHosts(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("host", (from, to) =>
      supabase.from("hosts").select(rows.HOST_COLUMNS, COUNT).eq("agency_id", viewer.agencyId).order("code").range(from, to),
    );
    return z.array(rows.hostRow).parse(data);
  },

  async saveHost(viewer, { id, name, type, status }) {
    const duplicateMessage = `${name} sudah ada di daftar.`;
    return saveRow(await createDataClient(), viewer, { table: "hosts", id, values: { name, type, status }, duplicateMessage });
  },

  async listAccounts(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("akun", (from, to) =>
      supabase
        .from("tiktok_accounts")
        .select(rows.ACCOUNT_COLUMNS, COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("code")
        .range(from, to),
    );
    return z.array(rows.accountRow).parse(data);
  },

  async saveAccount(viewer, { id, username, status }) {
    const duplicateMessage = `${username} sudah ada di daftar.`;
    return saveRow(await createDataClient(), viewer, { table: "tiktok_accounts", id, values: { username, status }, duplicateMessage });
  },

  async listCashCategories(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("kategori kas", (from, to) =>
      supabase
        .from("cash_categories")
        .select(rows.CATEGORY_COLUMNS, COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("name")
        .range(from, to),
    );
    return z.array(rows.categoryRow).parse(data);
  },

  async getLatestMonth(viewer) {
    const supabase = await createDataClient();
    const { data, error } = await supabase
      .from("live_sessions")
      .select("session_date")
      .eq("agency_id", viewer.agencyId)
      .order("session_date", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`Gagal membaca bulan terakhir: ${error.message}`);
    const row = z.object({ session_date: z.string() }).nullable().parse(data);
    return monthOf(row?.session_date ?? todayInJakarta());
  },

  async listSessionsByMonth(viewer, month) {
    const { start, end } = monthBounds(month);
    return listSessions(viewer, start, end);
  },

  async listSessionsByDate(viewer, date) {
    const nextDay = new Date(`${date}T00:00:00Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    return listSessions(viewer, date, nextDay.toISOString().slice(0, 10));
  },

  async saveSessions(viewer, date, sessions) {
    return callSave(await createDataClient(), "save_live_sessions", {
      p_agency_id: viewer.agencyId,
      p_date: date,
      p_sessions: sessions.map(rows.toSessionPayload),
    });
  },

  async updateSession(_, id, session) {
    const args = { p_session_id: id, p_session: rows.toSessionPayload(session) };
    return callSave(await createDataClient(), "update_live_session", args);
  },

  async getLastSessionByHost(viewer, date) {
    const supabase = await createDataClient();
    const { data, error } = await supabase.rpc("last_sessions_before", { p_agency_id: viewer.agencyId, p_date: date });
    if (error) throw new Error(`Gagal membaca jadwal terakhir: ${error.message}`);
    return new Map(z.array(rows.lastSessionRow).parse(data));
  },

  async listCashByMonth(viewer, month) {
    const supabase = await createDataClient();
    const { start, end } = monthBounds(month);
    const data = await fetchAll("kas", (from, to) =>
      supabase
        .from("cash_transactions")
        .select(rows.CASH_COLUMNS, COUNT)
        .eq("agency_id", viewer.agencyId)
        .gte("transaction_date", start)
        .lt("transaction_date", end)
        .order("transaction_date")
        .order("code")
        .range(from, to),
    );
    return z.array(rows.cashRow).parse(data);
  },

  async saveCash(viewer, id, input) {
    return saveRow(await createDataClient(), viewer, {
      table: "cash_transactions",
      id,
      values: {
        transaction_date: input.date,
        category_id: input.categoryId,
        description: input.description,
        qty: input.qty,
        amount: input.amount,
      },
      duplicateMessage: "Data ini baru saja disimpan. Muat ulang halaman.",
    });
  },

  async getRate(viewer, month) {
    const supabase = await createDataClient();
    const { data, error } = await supabase
      .from("exchange_rates")
      .select("usd_rate")
      .eq("agency_id", viewer.agencyId)
      .lte("month", `${month}-01`)
      .order("month", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`Gagal membaca kurs: ${error.message}`);
    return z.object({ usd_rate: z.number() }).nullable().parse(data)?.usd_rate ?? null;
  },

  async listRates(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("daftar kurs", (from, to) =>
      supabase
        .from("exchange_rates")
        .select("month, usd_rate", COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("month", { ascending: false })
        .range(from, to),
    );
    const row = z.object({ month: z.string(), usd_rate: z.number() });
    return z.array(row).parse(data).map((r): MonthlyRate => ({ month: monthOf(r.month), rate: r.usd_rate }));
  },

  async saveRate(viewer, { month, rate }) {
    const args = { p_agency_id: viewer.agencyId, p_month: `${month}-01`, p_rate: rate };
    return callSave(await createDataClient(), "set_exchange_rate", args);
  },

  async getFirstBalance(viewer) {
    const supabase = await createDataClient();
    const { data, error } = await supabase
      .from("monthly_closings")
      .select("month, opening_balance")
      .eq("agency_id", viewer.agencyId)
      .not("opening_balance", "is", null)
      .order("month")
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`Gagal membaca saldo awal: ${error.message}`);
    const row = z.object({ month: z.string(), opening_balance: z.number() }).nullable().parse(data);
    return row && { month: monthOf(row.month), amount: row.opening_balance };
  },

  async saveFirstBalance(viewer, { month, amount }) {
    const args = { p_agency_id: viewer.agencyId, p_month: `${month}-01`, p_amount: amount };
    return callSave(await createDataClient(), "set_opening_balance", args);
  },

  async getOpeningBalance(viewer, month) {
    const supabase = await createDataClient();
    const { data, error } = await supabase.rpc("opening_balance_for", {
      p_agency_id: viewer.agencyId,
      p_month: `${month}-01`,
    });
    if (error) throw new Error(`Gagal membaca saldo awal: ${error.message}`);
    return z.number().nullable().parse(data);
  },
};
