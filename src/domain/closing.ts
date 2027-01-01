/** Tutup buku: kapan sebuah bulan boleh dikunci atau dibuka lagi. Aturannya sama dengan close_month di database. */
import { shiftMonth } from "./calendar";
import { incompleteReason } from "./session";
import type { LiveSession } from "./types";

/** Bulan yang sudah ditutup, dengan angka saat ditutup. */
export interface Closing {
  month: string;
  closedAt: string;
  balance: number | null;
  profit: number | null;
}

interface CloseCheck {
  month: string;
  thisMonth: string;
  /** Bulan saldo awal pertama. null kalau belum diisi. */
  firstMonth: string | null;
  closings: Closing[];
}

const isClosed = (closings: Closing[], month: string) => closings.some((c) => c.month === month);

/** Alasan bulan belum bisa ditutup, atau null kalau bisa. */
export function closeProblem({ month, thisMonth, firstMonth, closings }: CloseCheck, format: (month: string) => string): string | null {
  if (isClosed(closings, month)) return `${format(month)} sudah tutup buku.`;
  if (month >= thisMonth) return `${format(month)} belum selesai.`;
  if (firstMonth === null || month < firstMonth) return "Saldo awal untuk bulan ini belum ada. Isi dulu di Pengaturan.";
  for (let earlier = firstMonth; earlier < month; earlier = shiftMonth(earlier, 1)) {
    if (!isClosed(closings, earlier)) return `Tutup dulu ${format(earlier)}.`;
  }
  return null;
}

/** Hanya bulan terakhir yang boleh dibuka, karena saldonya dipakai bulan sesudahnya. */
export function reopenProblem(month: string, closings: Closing[]): string | null {
  if (!isClosed(closings, month)) return "Bulan ini belum tutup buku.";
  return closings.some((c) => c.month > month) ? "Buka dulu bulan sesudahnya." : null;
}

interface WarningSource {
  sessions: LiveSession[];
  hasRate: boolean;
  /** Host yang gajinya sudah dibayar. null kalau aturan gaji belum dipakai. */
  paidHostIds: string[] | null;
  unpaidStaff: number;
  /** Laporan host yang belum diperiksa. Setelah tutup buku tidak bisa masuk lagi. */
  pendingReports: number;
  /** Host luar dan sub agent. */
  unpaidPartners: number;
  /** Uang keluar tanpa foto nota. */
  missingReceipts: number;
}

/** Hal yang sebaiknya dibereskan dulu. Tidak menghalangi tutup buku. */
export function closeWarnings({ sessions, hasRate, paidHostIds, unpaidStaff, pendingReports, unpaidPartners, missingReceipts }: WarningSource): string[] {
  const count = (test: (s: LiveSession) => boolean) => sessions.filter(test).length;
  const incomplete = count((s) => incompleteReason(s) !== null);
  const rejected = count((s) => s.review?.result === "rejected");
  const unreviewed = count((s) => s.review === null);
  const unpaid = paidHostIds && new Set(sessions.map((s) => s.hostId).filter((id) => !paidHostIds.includes(id))).size;
  return [
    pendingReports > 0 && `${pendingReports} laporan host belum diperiksa.`,
    incomplete > 0 && `${incomplete} data live belum lengkap.`,
    rejected > 0 && `${rejected} data live ditolak dan belum diperbaiki.`,
    unreviewed > 0 && `${unreviewed} data live belum diperiksa.`,
    !hasRate && "Kurs belum diisi, jadi omzet belum bisa dihitung.",
    unpaid !== null && unpaid > 0 && `Gaji ${unpaid} host belum tercatat dibayar.`,
    unpaidStaff > 0 && `Gaji ${unpaidStaff} karyawan belum tercatat dibayar.`,
    unpaidPartners > 0 && `Bonus ${unpaidPartners} host luar atau sub agent belum tercatat dibayar.`,
    missingReceipts > 0 && `${missingReceipts} uang keluar belum ada bukti.`,
  ].filter((warning) => warning !== false);
}

/** Tanggal yang masih punya data live yang perlu ditindaklanjuti owner atau manager. */
export function datesToReview(sessions: LiveSession[]): { date: string; count: number }[] {
  const open = sessions.filter((s) => s.review?.result !== "approved");
  return [...Map.groupBy(open, (s) => s.date)]
    .map(([date, items]) => ({ date, count: items.length }))
    .toSorted((a, b) => a.date.localeCompare(b.date));
}
