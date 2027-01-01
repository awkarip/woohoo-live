"use server";

import { z } from "zod";
import { minutesInJakarta, todayInJakarta } from "@/domain/calendar";
import type { FormState } from "@/domain/form-state";
import { applyReport, parseReport, REPORT_FIELDS, REPORT_PHOTOS, type PhotoKind, type ReportForm } from "@/domain/live-report";
import { parseClock } from "@/domain/parse-input";
import { isJpeg, MAX_RECEIPT_BYTES } from "@/domain/receipt";
import { failure, finish, INVALID } from "./action-result";
import { currentSource } from "./current-source";
import { getHostViewer } from "./host-viewer";
import { loadReportReview } from "./load-report";
import type { Photo } from "./report-source";
import { requireAccess } from "./viewer";

const text = z.string().max(400);
const reportSchema = z.object(Object.fromEntries(REPORT_FIELDS.map((f) => [f, text])) as Record<keyof ReportForm, typeof text>).extend({ id: text });

/** Hanya untuk host. Laporannya selalu milik host yang login, apa pun isi formnya. */
export async function submitReport(_: FormState, form: FormData): Promise<FormState> {
  const host = await getHostViewer();
  // Pilihan yang belum diklik tidak ikut terkirim.
  const fields = Object.fromEntries(["id", ...REPORT_FIELDS].map((f) => [f, form.get(f) ?? ""]));
  const parsed = reportSchema.safeParse(fields);
  if (!parsed.success) return INVALID;
  const today = todayInJakarta();
  const { id: sentId, ...values } = parsed.data;
  const id = sentId || null;
  const old = id ? (await currentSource().listOwnReports(host, "2000-01-01")).find((r) => r.id === id) : undefined;
  if (id && !old) return failure("Laporan tidak ditemukan. Muat ulang halaman.");
  // Laporan lama tetap bisa diperbaiki walau sudah lewat batas harinya.
  const result = parseReport(old ? { ...values, date: old.date } : values, old?.date ?? today, !old || old.date === today ? minutesInJakarta() : 1439);
  if (!result.ok) return failure(result.error);

  const photos: Partial<Record<PhotoKind, Photo>> = {};
  for (const { kind, label } of REPORT_PHOTOS) {
    const photo = form.get(kind);
    if (!(photo instanceof File) || photo.size === 0) {
      if (old) continue;
      return failure(`${label} belum dipilih.`);
    }
    if (photo.size > MAX_RECEIPT_BYTES) return failure(`${label} terlalu besar.`);
    const bytes = new Uint8Array(await photo.arrayBuffer());
    // Diperiksa dari isinya, bukan dari nama atau tipe yang dikirim browser.
    if (!isJpeg(bytes)) return failure(`${label} tidak bisa dibaca. Coba foto lain.`);
    photos[kind] = bytes;
  }
  return finish(await currentSource().submitReport(host, id, result.value, photos), "Laporan terkirim.");
}

const approveSchema = z.object({ id: text.min(1), schedule: text.optional(), checkIn: text.optional(), confirmed: text });
const CONFIRM_KEEP = "tetap-manual";

export async function approveReport(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("live");
  const parsed = approveSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return INVALID;
  const { id, schedule = "", checkIn = "", confirmed } = parsed.data;
  const report = await currentSource().getReport(viewer, id);
  if (!report) return failure("Laporan tidak ditemukan. Muat ulang halaman.");

  const { session, applied, effect } = await loadReportReview(viewer, report);
  if (effect === "keep" && confirmed !== CONFIRM_KEEP) {
    return { status: "confirm", message: "Data live host ini sudah diisi manual, jadi angkanya tidak akan diubah.", confirmed: CONFIRM_KEEP };
  }
  const [plan, arrival] = [parseClock(schedule), parseClock(checkIn)];
  if (!plan.ok) return failure("Jadwal harus seperti 6:10.");
  if (!arrival.ok) return failure("Jam masuk harus seperti 6:10.");
  const next = applyReport(report, session, applied, { scheduleMin: plan.value, checkInMin: arrival.value });
  if (!next.ok) return failure(next.error);
  const review = { result: "approved" as const, sessionId: next.value ? (session?.id ?? null) : null, session: next.value, applied };
  return finish(await currentSource().reviewReport(viewer, id, review), next.value ? "Disetujui dan masuk ke Input Live." : "Laporan disetujui.");
}

const rejectSchema = z.object({ id: text.min(1), note: z.string().trim().min(1).max(300) });

export async function rejectReport(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("live");
  const parsed = rejectSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return failure("Tulis alasannya, supaya host tahu apa yang harus diperbaiki.");
  return finish(await currentSource().reviewReport(viewer, parsed.data.id, { result: "rejected", note: parsed.data.note }), "Laporan ditolak dan dikembalikan ke host.");
}
