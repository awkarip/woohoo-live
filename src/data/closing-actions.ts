"use server";

import { z } from "zod";
import { isDate, isMonth } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import type { FormState } from "@/domain/form-state";
import { canBulkApprove, incompleteReason } from "@/domain/session";
import { formatMonth } from "@/lib/format";
import { failure, finish, INVALID, OWNER_ONLY } from "./action-result";
import { loadClosingCheck } from "./closing-check";
import { currentSource } from "./current-source";
import { getViewer } from "./viewer";

const month = z.string().refine(isMonth);
const date = z.string().refine(isDate);
const closeForm = z.object({ month, confirmed: z.string().max(2000) });
const reviewForm = z.object({ id: z.string().min(1).max(64), date, result: z.enum(["approved", "rejected"]), note: z.string().trim().max(300) });

export async function closeMonth(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = closeForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const check = await loadClosingCheck(viewer, fields.data.month);
  if (check.closeProblem) return failure(check.closeProblem);
  // Persetujuan hanya berlaku untuk peringatan yang dibaca owner.
  const approval = check.warnings.join(" ");
  if (approval && fields.data.confirmed !== approval) {
    return { status: "confirm", message: `Masih ada yang belum beres: ${approval}`, confirmed: approval };
  }
  return finish(await currentSource().closeMonth(viewer, check.month), `${formatMonth(check.month)} sudah tutup buku.`);
}

export async function reopenMonth(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const parsed = month.safeParse(form.get("month"));
  if (!parsed.success) return INVALID;
  return finish(await currentSource().reopenMonth(viewer, parsed.data), `${formatMonth(parsed.data)} dibuka lagi.`);
}

export async function reviewSession(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = reviewForm.safeParse(Object.fromEntries(form));
  if (!fields.success) return failure("Pilih hasil pemeriksaan.");
  const { id, result, note } = fields.data;
  const session = (await currentSource().listSessionsByDate(viewer, fields.data.date)).find((s) => s.id === id);
  if (!session) return failure("Data tidak ditemukan. Muat ulang halaman.");
  const problem = incompleteReason(session);
  if (result === "approved" && problem) return failure(`${problem}. Lengkapi dulu datanya.`);
  if (result === "rejected" && !note) return failure("Tulis alasannya, supaya manager tahu apa yang harus diperbaiki.");
  return finish(await currentSource().reviewSessions(viewer, [id], { result, note }), result === "approved" ? "Disetujui." : "Ditolak.");
}

/** Menyetujui semua data lengkap yang belum diperiksa di satu tanggal. Yang ditolak tidak ikut. */
export async function approveDate(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) return OWNER_ONLY;
  const fields = z.object({ date, count: z.coerce.number() }).safeParse(Object.fromEntries(form));
  if (!fields.success) return INVALID;
  const sessions = await currentSource().listSessionsByDate(viewer, fields.data.date);
  const ids = sessions.filter(canBulkApprove).map((s) => s.id);
  if (ids.length !== fields.data.count) return failure("Datanya baru saja berubah. Muat ulang halaman, lalu periksa lagi.");
  return finish(await currentSource().reviewSessions(viewer, ids, { result: "approved", note: "" }), `${ids.length} data disetujui.`);
}
