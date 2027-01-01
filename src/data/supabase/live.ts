/** Host, akun TikTok, dan live harian, dari Supabase. */
import { z } from "zod";
import { monthOf, todayInJakarta } from "@/domain/calendar";
import { createDataClient } from "@/lib/supabase/server";
import type { LiveSource } from "../source";
import type { Viewer } from "../viewer";
import { COUNT, fetchAll, monthBounds } from "./fetch-all";
import * as rows from "./rows";
import { callSave, saveRow } from "./save-row";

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

export const supabaseLive: LiveSource = {
  async listHosts(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("host", (from, to) =>
      supabase.from("hosts").select(rows.HOST_COLUMNS, COUNT).eq("agency_id", viewer.agencyId).order("code").range(from, to),
    );
    return z.array(rows.hostRow).parse(data);
  },

  async saveHost(viewer, { id, name, type, status, note }) {
    const duplicateMessage = `${name} sudah ada di daftar.`;
    return saveRow(await createDataClient(), viewer, { table: "hosts", id, values: { name, type, status, note }, duplicateMessage });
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

  async saveAccount(viewer, { id, username, status, note }) {
    const duplicateMessage = `${username} sudah ada di daftar.`;
    return saveRow(await createDataClient(), viewer, { table: "tiktok_accounts", id, values: { username, status, note }, duplicateMessage });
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
};
