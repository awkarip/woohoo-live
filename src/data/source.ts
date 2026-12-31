import type {
  ActiveStatus,
  CashCategory,
  CashTransaction,
  Host,
  HostType,
  LiveSession,
  TiktokAccount,
} from "@/domain/types";
import type { OpeningBalance } from "@/domain/finance";
import type { CashInput } from "@/domain/finance-input";
import type { SessionInput } from "@/domain/session-draft";
import type { Viewer } from "./viewer";

/** Akun dan jadwal terakhir seorang host, untuk mengisi form otomatis. */
export interface LastSession {
  accountId: string;
  scheduleMin: number | null;
}

/** `id` kosong berarti data baru. Kode dibuat database, bukan pengguna. */
export interface HostInput {
  id: string | null;
  name: string;
  type: HostType;
  status: ActiveStatus;
}

export interface AccountInput {
  id: string | null;
  username: string;
  status: ActiveStatus;
}

/** Kurs yang diisi untuk satu bulan. */
export interface MonthlyRate {
  month: string;
  rate: number;
}

/** `error` adalah pesan untuk pengguna. Gangguan teknis dilempar sebagai Error. */
export type SaveResult = { ok: true } | { ok: false; error: string };

/** Semua cara membaca dan menyimpan data. Ada dua isi: Supabase dan data palsu. */
export interface DataSource {
  listHosts(viewer: Viewer): Promise<Host[]>;
  saveHost(viewer: Viewer, input: HostInput): Promise<SaveResult>;
  listAccounts(viewer: Viewer): Promise<TiktokAccount[]>;
  saveAccount(viewer: Viewer, input: AccountInput): Promise<SaveResult>;
  listCashCategories(viewer: Viewer): Promise<CashCategory[]>;
  /** Bulan terakhir yang ada datanya, atau bulan ini kalau masih kosong. */
  getLatestMonth(viewer: Viewer): Promise<string>;
  listSessionsByMonth(viewer: Viewer, month: string): Promise<LiveSession[]>;
  listSessionsByDate(viewer: Viewer, date: string): Promise<LiveSession[]>;
  /** Semua masuk, atau tidak sama sekali. */
  saveSessions(viewer: Viewer, date: string, sessions: SessionInput[]): Promise<SaveResult>;
  /** Host dan tanggal tidak berubah. */
  updateSession(viewer: Viewer, id: string, session: SessionInput): Promise<SaveResult>;
  /** Kuncinya ID host. Hanya melihat sesi sebelum `date`. */
  getLastSessionByHost(viewer: Viewer, date: string): Promise<Map<string, LastSession>>;
  listCashByMonth(viewer: Viewer, month: string): Promise<CashTransaction[]>;
  saveCash(viewer: Viewer, id: string | null, input: CashInput): Promise<SaveResult>;
  /** Kurs yang berlaku di bulan itu. */
  getRate(viewer: Viewer, month: string): Promise<number | null>;
  /** Semua kurs yang pernah diisi, terbaru di atas. */
  listRates(viewer: Viewer): Promise<MonthlyRate[]>;
  saveRate(viewer: Viewer, input: MonthlyRate): Promise<SaveResult>;
  /** Saldo awal bulan. Selalu null untuk officer. */
  getOpeningBalance(viewer: Viewer, month: string): Promise<number | null>;
  /** Saldo awal pertama yang diisi owner. */
  getFirstBalance(viewer: Viewer): Promise<OpeningBalance | null>;
  saveFirstBalance(viewer: Viewer, input: OpeningBalance): Promise<SaveResult>;
}
