/** Tutup buku dan verifikasi sesi dari Supabase. */
import { z } from "zod";
import { monthOf } from "@/domain/calendar";
import type { Closing } from "@/domain/closing";
import { createDataClient } from "@/lib/supabase/server";
import type { ClosingSource } from "../closing-source";
import { fetchAll } from "./fetch-all";
import { callSave } from "./save-row";

const closingRow = z
  .object({
    month: z.string(),
    closed_at: z.string(),
    closing_balance: z.number().nullable(),
    net_profit: z.number().nullable(),
  })
  .transform((row): Closing => ({
    month: monthOf(row.month),
    closedAt: row.closed_at,
    balance: row.closing_balance,
    profit: row.net_profit,
  }));

export const supabaseClosing: ClosingSource = {
  async listClosings(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("tutup buku", (from, to) =>
      supabase
        .from("monthly_closings")
        .select("month, closed_at, closing_balance, net_profit", { count: "exact" })
        .eq("agency_id", viewer.agencyId)
        .not("closed_at", "is", null)
        .order("month", { ascending: false })
        .range(from, to),
    );
    return z.array(closingRow).parse(data);
  },

  async isMonthClosed(viewer, month) {
    const supabase = await createDataClient();
    const { data, error } = await supabase.rpc("month_is_closed", { p_agency_id: viewer.agencyId, p_month: `${month}-01` });
    if (error) throw new Error(`Gagal membaca status tutup buku: ${error.message}`);
    return z.boolean().parse(data);
  },

  async closeMonth(viewer, month) {
    return callSave(await createDataClient(), "close_month", { p_agency_id: viewer.agencyId, p_month: `${month}-01` });
  },

  async reopenMonth(viewer, month) {
    return callSave(await createDataClient(), "reopen_month", { p_agency_id: viewer.agencyId, p_month: `${month}-01` });
  },

  async reviewSessions(viewer, sessionIds, { result, note }) {
    return callSave(await createDataClient(), "review_sessions", {
      p_agency_id: viewer.agencyId,
      p_session_ids: sessionIds,
      p_result: result,
      p_note: note,
    });
  },
};
