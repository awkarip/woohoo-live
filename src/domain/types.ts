export type Role = "owner" | "officer";

export const SESSION_STATUSES = ["HADIR", "SAKIT", "IZIN", "LIBUR", "TANPA KETERANGAN", "RESIGN"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];
export type HostType = "KONTRAK" | "PROBATION" | "TRAINING" | "BELUM DIISI";
export type ActiveStatus = "AKTIF" | "NONAKTIF" | "PERLU KONFIRMASI";
export type CashType = "income" | "expense";

export interface Host {
  id: string;
  code: string;
  name: string;
  type: HostType;
  status: ActiveStatus;
}

export interface TiktokAccount {
  id: string;
  code: string;
  username: string;
  status: ActiveStatus;
}

/** Hasil live di satu akun. Satu sesi bisa punya dua. */
export interface SessionAccount {
  slot: 1 | 2;
  accountId: string | null;
  durationMin: number | null;
  coins: number;
  usd: number;
  violation: string;
}

/** Satu host di satu tanggal. Jam disimpan sebagai menit sejak 00:00. */
export interface LiveSession {
  id: string;
  code: string;
  /** yyyy-mm-dd */
  date: string;
  hostId: string;
  /** null = belum diisi, bisa terjadi di data lama */
  status: SessionStatus | null;
  scheduleMin: number | null;
  checkInMin: number | null;
  note: string;
  accounts: SessionAccount[];
}

export interface CashCategory {
  id: string;
  name: string;
  type: CashType;
  isSensitive: boolean;
}

export interface CashTransaction {
  id: string;
  code: string;
  /** yyyy-mm-dd */
  date: string;
  description: string;
  categoryId: string;
  /** Disimpan di transaksi. Jangan diambil dari kategori saat menghitung. */
  type: CashType;
  qty: number;
  amount: number;
}