"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isDate } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import type { FormState } from "@/domain/form-state";
import { cellKey, DAY_COLORS, parseCell, weekOf, type ScheduleChange } from "@/domain/schedule";
import { currentSource } from "./current-source";
import { requireAccess } from "./viewer";

const cellsSchema = z
  .array(z.object({ kind: z.enum(["host", "staff"]), personId: z.string().min(1).max(64), date: z.string().refine(isDate), text: z.string().max(20) }))
  .min(1)
  .max(1400);

export type SaveSchedulesResult = { ok: true; message: string } | { ok: false; error: string };

/** Hanya kotak yang diubah. Sementara ini owner dan manager, nanti talent manager. */
export async function saveSchedules(input: z.input<typeof cellsSchema>): Promise<SaveSchedulesResult> {
  const viewer = await requireAccess("live");
  const cells = cellsSchema.safeParse(input);
  if (!cells.success) return { ok: false, error: "Isian tidak valid. Muat ulang halaman." };
  if (!canSeeFinance(viewer.role) && cells.data.some((c) => c.kind === "staff")) return { ok: false, error: "Jadwal karyawan hanya bisa diubah owner." };
  const changes = new Map<string, ScheduleChange>();
  for (const { kind, personId, date, text } of cells.data) {
    const parsed = parseCell(text);
    if (!parsed.ok) return { ok: false, error: "Ada isian yang tidak terbaca. Isi jam masuknya saja, contohnya 9." };
    changes.set(cellKey(personId, date), { kind, personId, date, value: parsed.value });
  }
  const saved = await currentSource().saveSchedules(viewer, [...changes.values()]);
  if (!saved.ok) return saved;
  revalidatePath("/", "layout");
  return { ok: true, message: `Jadwal tersimpan, ${changes.size} kotak berubah.` };
}

const colorForm = z.object({ date: z.string().refine(isDate), color: z.enum(["", ...DAY_COLORS]), wholeWeek: z.literal("yes").optional() });

/** Warna hari hanya tampilan, jadi tetap bisa diubah walau bulannya sudah tutup buku. */
export async function saveDayColor(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("live");
  const fields = colorForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return { status: "error", message: "Pilih warnanya dulu." };
  const { date, color, wholeWeek } = fields.data;
  const saved = await currentSource().saveDayColors(viewer, wholeWeek ? weekOf(date) : [date], color || null);
  if (!saved.ok) return { status: "error", message: saved.error };
  revalidatePath("/", "layout");
  return { status: "saved", message: wholeWeek ? "Warna semua hari tersimpan." : "Warna hari tersimpan." };
}
