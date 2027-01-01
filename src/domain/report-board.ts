/** Siapa yang sudah dan belum mengirim laporan live, untuk Input Live. */
import type { LiveReport } from "./live-report";

export interface ExpectedHost {
  id: string;
  scheduleMin: number | null;
  /** Menurut Absensi tidak live, jadi laporannya tidak ditunggu. */
  isAbsent: boolean;
}

export interface ReportBoard {
  /** Dari semua tanggal, supaya yang telat dikirim tidak terlewat. Tanggal yang dibuka di depan. */
  toCheck: LiveReport[];
  /** Ditolak dan belum dikirim ulang oleh host. */
  returned: LiveReport[];
  /** Seharusnya sudah live, tapi laporannya belum ada. */
  missing: string[];
  /** Jam masuknya belum lewat. */
  later: string[];
}

interface BoardSource {
  date: string;
  today: string;
  nowMin: number;
  /** Semua laporan yang belum diperiksa. */
  pending: LiveReport[];
  /** Semua laporan di tanggal itu. */
  ofDate: LiveReport[];
  /** Host aktif yang data live-nya belum ada di tanggal itu. */
  waiting: ExpectedHost[];
}

/** Yang belum punya jadwal diurutkan paling bawah. */
export const NO_SCHEDULE = 9999;

export function reportBoard({ date, today, nowMin, pending, ofDate, waiting }: BoardSource): ReportBoard {
  const unrecorded = new Set(waiting.map((h) => h.id));
  const returned = ofDate.filter((r) => r.status === "rejected" && unrecorded.has(r.hostId));
  const reported = new Set([...pending.filter((r) => r.date === date), ...returned].map((r) => r.hostId));
  const silent = waiting
    .filter((h) => !h.isAbsent && !reported.has(h.id))
    .toSorted((a, b) => (a.scheduleMin ?? NO_SCHEDULE) - (b.scheduleMin ?? NO_SCHEDULE));
  const isLater = (h: ExpectedHost) => date > today || (date === today && h.scheduleMin !== null && h.scheduleMin > nowMin);
  return {
    toCheck: [...pending.filter((r) => r.date === date), ...pending.filter((r) => r.date !== date)],
    returned,
    missing: silent.filter((h) => !isLater(h)).map((h) => h.id),
    later: silent.filter(isLater).map((h) => h.id),
  };
}
