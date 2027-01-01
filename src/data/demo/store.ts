import { monthOf, todayInJakarta } from "@/domain/calendar";
import { formatMonth } from "@/lib/format";
import type { SaveResult } from "../source";
import type { Viewer } from "../viewer";
import { demoAgencies, type DemoAgency } from "./seed";

/** Penolakan, cocok untuk semua jenis hasil simpan. */
export type Failure = Extract<SaveResult, { ok: false }>;

export function agencyOf(viewer: Viewer): DemoAgency {
  const agency = demoAgencies(todayInJakarta()).find((a) => a.id === viewer.agencyId);
  if (!agency) throw new Error("Agensi tidak ditemukan.");
  return agency;
}

/** Demo yang dibuka banyak orang tidak boleh saling mengubah isinya. */
export const isReadOnly = () => process.env.NODE_ENV === "production";
export const READ_ONLY: Failure = { ok: false, error: "Mode contoh ini hanya untuk dilihat, jadi tidak bisa menyimpan." };
export const NOT_FOUND: Failure = { ok: false, error: "Data tidak ditemukan. Muat ulang halaman." };
export const WALLET_INACTIVE: Failure = { ok: false, error: "Pilih rekening yang aktif." };

/** Pesan kalau salah satu tanggal ada di bulan yang sudah tutup buku. Di Supabase dijaga trigger. */
export function lockedMonth(agency: DemoAgency, ...dates: (string | undefined)[]): Failure | null {
  const closed = agency.closings.find((c) => dates.some((date) => date && monthOf(date) === c.month));
  return closed ? { ok: false, error: `${formatMonth(closed.month)} sudah tutup buku.` } : null;
}
