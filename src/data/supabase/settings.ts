/** Profil agensi dan riwayat perubahan. */
import { z } from "zod";
import type { ChangeRow } from "@/domain/change-log";
import { EMPTY_COMPANY } from "@/domain/company";
import { canSeeFinance } from "@/domain/finance";
import { createDataClient } from "@/lib/supabase/server";
import type { SettingsSource } from "../settings-source";
import { callSave } from "./save-row";

const companyRow = z.object({
  address: z.string(),
  approver: z.string(),
  shifts: z.array(z.object({ name: z.string(), start_min: z.number() }).transform((s) => ({ name: s.name, startMin: s.start_min }))),
});
const data = z.record(z.string(), z.unknown()).nullable();
const changeRow = z
  .object({
    id: z.number(),
    created_at: z.string(),
    actor_id: z.string().nullable(),
    table_name: z.string(),
    action: z.enum(["INSERT", "UPDATE", "DELETE"]),
    before_data: data,
    after_data: data,
  })
  .transform((row): ChangeRow => ({ id: row.id, at: row.created_at, actorId: row.actor_id, table: row.table_name, action: row.action, before: row.before_data, after: row.after_data }));

export const supabaseSettings: SettingsSource = {
  async getCompany(viewer) {
    const supabase = await createDataClient();
    const { data: row, error } = await supabase.from("agency_settings").select("address, approver, shifts").eq("agency_id", viewer.agencyId).maybeSingle();
    if (error) throw new Error(`Gagal membaca profil perusahaan: ${error.message}`);
    return companyRow.nullable().parse(row) ?? EMPTY_COMPANY;
  },
  async saveCompany(viewer, { name, address, approver }) {
    return callSave(await createDataClient(), "save_agency_profile", { p_agency_id: viewer.agencyId, p_name: name, p_address: address, p_approver: approver });
  },
  async saveShifts(viewer, shifts) {
    const rows = shifts.map((s) => ({ name: s.name, start_min: s.startMin }));
    return callSave(await createDataClient(), "save_agency_shifts", { p_agency_id: viewer.agencyId, p_shifts: rows });
  },
  async listChanges(viewer, { tables, before, limit }) {
    if (!canSeeFinance(viewer.role)) return [];
    const supabase = await createDataClient();
    let query = supabase
      .from("audit_logs")
      .select("id, created_at, actor_id, table_name, action, before_data, after_data")
      .eq("agency_id", viewer.agencyId)
      .order("id", { ascending: false })
      .limit(limit);
    if (tables.length > 0) query = query.in("table_name", tables);
    if (before !== null) query = query.lt("id", before);
    const { data: rows, error } = await query;
    if (error) throw new Error(`Gagal membaca riwayat perubahan: ${error.message}`);
    return z.array(changeRow).parse(rows);
  },
};
