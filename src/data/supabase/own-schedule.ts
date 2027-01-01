/** Jadwal milik sendiri. Orangnya ditentukan database dari akun yang login. */
import { z } from "zod";
import { DAY_MARKS } from "@/domain/attendance";
import { createDataClient } from "@/lib/supabase/server";
import type { OwnDay, OwnScheduleSource } from "../own-schedule-source";

const dayRow = z
  .object({ work_date: z.string(), start_min: z.number().nullable(), end_min: z.number().nullable(), mark: z.enum(DAY_MARKS).nullable() })
  .transform((row): OwnDay => ({ date: row.work_date, plan: row.start_min === null ? null : { startMin: row.start_min, endMin: row.end_min }, mark: row.mark }));

async function readOwn(from: string, to: string): Promise<OwnDay[]> {
  const supabase = await createDataClient();
  const { data, error } = await supabase.rpc("my_schedule", { p_from: from, p_to: to });
  if (error) throw new Error(`Gagal membaca jadwal: ${error.message}`);
  return z.array(dayRow).parse(data);
}

export const supabaseOwnSchedule: OwnScheduleSource = {
  async listHostSchedule(_, from, to) {
    return readOwn(from, to);
  },
  async listStaffSchedule(viewer, from, to) {
    const supabase = await createDataClient();
    const { data, error } = await supabase.from("members").select("staff_id").eq("user_id", viewer.userId).maybeSingle();
    if (error) throw new Error(`Gagal membaca akun: ${error.message}`);
    return z.object({ staff_id: z.string().nullable() }).nullable().parse(data)?.staff_id ? readOwn(from, to) : null;
  },
};
