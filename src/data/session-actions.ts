"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isDate } from "@/domain/calendar";
import type { FormState } from "@/domain/form-state";
import { DRAFT_FIELDS, firstDraftError, parseDraft, type DraftErrors, type SessionInput } from "@/domain/session-draft";
import { totalCoins, validateSession } from "@/domain/session";
import { syncKey } from "@/domain/session-sync";
import { formatNumber } from "@/lib/format";
import { currentSource } from "./current-source";
import { loadSessionSyncs } from "./load-session-syncs";
import { requireAccess } from "./viewer";

const id = z.string().min(1).max(64);
const date = z.string().refine(isDate);
const draftSchema = z.object(Object.fromEntries(DRAFT_FIELDS.map((field) => [field, z.string().max(300)])) as Record<
  (typeof DRAFT_FIELDS)[number],
  z.ZodString
>);
const bulkSchema = z.object({
  date,
  sessions: z.array(z.object({ hostId: id, draft: draftSchema })).min(1).max(200),
});

export type SaveSessionsInput = z.input<typeof bulkSchema>;
export type SaveSessionsResult =
  | { ok: true; message: string }
  | { ok: false; error: string; rowErrors?: Record<string, DraftErrors> };

/** Nama dan total sesi dipakai di hampir semua halaman. */
const refresh = () => revalidatePath("/", "layout");

export async function saveSessions(input: SaveSessionsInput): Promise<SaveSessionsResult> {
  const viewer = await requireAccess("live");
  const parsed = bulkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Isian tidak valid. Muat ulang halaman." };

  const sessions: SessionInput[] = [];
  const rowErrors: Record<string, DraftErrors> = {};
  for (const { hostId, draft } of parsed.data.sessions) {
    const result = parseDraft(hostId, draft);
    if (result.ok) sessions.push(result.value);
    else rowErrors[hostId] = result.errors;
  }
  if (Object.keys(rowErrors).length > 0) return { ok: false, error: "Ada isian yang perlu diperbaiki.", rowErrors };

  const saved = await currentSource().saveSessions(viewer, parsed.data.date, sessions);
  // Saat ditolak, daftar tetap dimuat ulang karena mungkin orang lain baru saja menyimpan host yang sama.
  refresh();
  return saved.ok ? { ok: true, message: `${sessions.length} host tersimpan.` } : saved;
}

const editSchema = draftSchema.extend({ id, date, confirmed: z.string() });
const CONFIRM_CLEAR = "hapus-hasil";

export async function updateSession(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("live");
  const parsed = editSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", message: "Isian tidak valid. Muat ulang halaman." };
  const { id: sessionId, date: sessionDate, confirmed, ...draft } = parsed.data;

  const current = (await currentSource().listSessionsByDate(viewer, sessionDate)).find((s) => s.id === sessionId);
  if (!current) return { status: "error", message: "Data tidak ditemukan. Muat ulang halaman." };

  const result = parseDraft(current.hostId, draft);
  if (!result.ok) {
    const problem = firstDraftError(result.errors) ?? "isian tidak valid";
    return { status: "error", message: `${problem.charAt(0).toUpperCase()}${problem.slice(1)}.` };
  }
  const coins = totalCoins(current);
  if (result.value.status !== "HADIR" && coins > 0 && confirmed !== CONFIRM_CLEAR) {
    const message = `${formatNumber(coins)} koin yang tercatat akan dihapus karena host tidak hadir.`;
    return { status: "confirm", message, confirmed: CONFIRM_CLEAR };
  }

  const saved = await currentSource().updateSession(viewer, sessionId, result.value);
  if (!saved.ok) return { status: "error", message: saved.error };
  refresh();
  return { status: "saved", message: "Tersimpan." };
}

const syncSchema = z.object({ id, date, seen: z.string().max(300) });

/** Menyamakan jam masuk, jadwal, atau status satu sesi dengan Absensi. Nilainya dihitung ulang di server. */
export async function syncSession(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAccess("live");
  const parsed = syncSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", message: "Isian tidak valid. Muat ulang halaman." };

  const found = (await loadSessionSyncs(viewer, parsed.data.date, parsed.data.date)).find((s) => s.session.id === parsed.data.id);
  if (!found || syncKey(found.sync) !== parsed.data.seen) return { status: "error", message: "Datanya baru saja berubah. Muat ulang halaman." };
  if (!found.sync.next) return { status: "error", message: "Ubah lewat tombol Ubah, karena hasil live-nya ikut berubah." };

  const next = { ...found.session, ...found.sync.next };
  const [problem] = validateSession(next);
  if (problem) return { status: "error", message: `Lengkapi dulu lewat tombol Ubah: ${problem}.` };
  const saved = await currentSource().updateSession(viewer, next.id, next);
  if (!saved.ok) return { status: "error", message: saved.error };
  refresh();
  return { status: "saved", message: "Sudah disamakan dengan Absensi." };
}
