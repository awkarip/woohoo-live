import type { OpeningBalance } from "@/domain/finance";
import type { CashInput, CategoryInput, DebtInput, TransferInput, WalletInput } from "@/domain/finance-input";
import type { PayoutTotal } from "@/domain/payout";
import type { SessionInput } from "@/domain/session-draft";
import type {
  ActiveStatus,
  CashCategory,
  CashItem,
  CashTransaction,
  CashType,
  Debt,
  Host,
  HostType,
  LiveSession,
  TiktokAccount,
  Wallet,
  WalletTransfer,
} from "@/domain/types";
import type { Balances } from "@/domain/wallet";
import type { AccessSource } from "./access-source";
import type { AttendanceSource } from "./attendance-source";
import type { ClosingSource } from "./closing-source";
import type { OwnScheduleSource } from "./own-schedule-source";
import type { PartnerSource } from "./partner-source";
import type { PayrollSource } from "./payroll-source";
import type { PeopleSource } from "./people-source";
import type { ReportSource } from "./report-source";
import type { SettingsSource } from "./settings-source";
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
  note: string;
}

export interface AccountInput {
  id: string | null;
  username: string;
  status: ActiveStatus;
  note: string;
}

/** Kurs yang diisi untuk satu bulan. */
export interface MonthlyRate {
  month: string;
  rate: number;
}

/** Uang yang langsung keluar saat kasbon dibuat. */
export interface Disbursement {
  walletId: string;
  categoryId: string;
}

/** `error` adalah pesan untuk pengguna. Gangguan teknis dilempar sebagai Error. */
export type SaveResult = { ok: true } | { ok: false; error: string };

/** Seperti SaveResult, ditambah ID barisnya supaya fotonya bisa langsung dipasang. */
export type SavedRow = { ok: true; id: string } | { ok: false; error: string };

/** Host, akun TikTok, dan live harian. */
export interface LiveSource {
  listHosts(viewer: Viewer): Promise<Host[]>;
  saveHost(viewer: Viewer, input: HostInput): Promise<SaveResult>;
  listAccounts(viewer: Viewer): Promise<TiktokAccount[]>;
  saveAccount(viewer: Viewer, input: AccountInput): Promise<SaveResult>;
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
}

/** Kas, kategori, utang piutang, dan pencairan TikTok. */
export interface CashSource {
  listCashCategories(viewer: Viewer): Promise<CashCategory[]>;
  /** Tipe kategori lama tidak berubah. */
  saveCategory(viewer: Viewer, id: string | null, input: CategoryInput): Promise<SaveResult>;
  listCashByMonth(viewer: Viewer, month: string): Promise<CashTransaction[]>;
  /** `fixType` membetulkan jenis kas lama yang beda dari kategorinya. */
  saveCash(viewer: Viewer, id: string | null, input: CashInput, fixType?: CashType): Promise<SavedRow>;
  /** Menambah beberapa kas sekaligus. Kalau satu ditolak, tidak ada yang tersimpan. */
  addCash(viewer: Viewer, inputs: CashInput[]): Promise<SaveResult>;
  /** Mengganti isi notanya. Nominal kasnya tidak berubah. */
  saveCashItems(viewer: Viewer, cashId: string, items: CashItem[]): Promise<SaveResult>;
  /** Tagihan yang belum lunas, ditambah yang masih ada kegiatannya sejak `since`. Kosong untuk manager. */
  listDebts(viewer: Viewer, since: string): Promise<Debt[]>;
  /** Jenis tagihan lama tidak berubah. `disbursement` hanya untuk tagihan baru. */
  saveDebt(viewer: Viewer, id: string | null, input: DebtInput, disbursement: Disbursement | null): Promise<SaveResult>;
  /** Mencatat kas baru yang membayar tagihan. */
  payDebt(viewer: Viewer, debtId: string, input: CashInput): Promise<SaveResult>;
  /** Kas masuk yang mencairkan live di bulan itu. */
  listPayouts(viewer: Viewer, liveMonth: string): Promise<CashTransaction[]>;
  /** Bulan yang kosong tidak ikut. */
  listPayoutTotals(viewer: Viewer, from: string, to: string): Promise<PayoutTotal[]>;
}

/** Rekening, transfer, kurs, dan saldo awal. */
export interface WalletSource {
  /** Rekening utama di atas. */
  listWallets(viewer: Viewer): Promise<Wallet[]>;
  saveWallet(viewer: Viewer, id: string | null, input: WalletInput): Promise<SaveResult>;
  /** Selalu kosong untuk manager. */
  listTransfersByMonth(viewer: Viewer, month: string): Promise<WalletTransfer[]>;
  saveTransfer(viewer: Viewer, id: string | null, input: TransferInput): Promise<SaveResult>;
  /** Saldo tiap rekening di awal bulan. Kosong untuk manager, atau kalau saldo awal belum diisi. */
  getWalletBalances(viewer: Viewer, month: string): Promise<Balances>;
  /** Kurs yang berlaku di bulan itu. */
  getRate(viewer: Viewer, month: string): Promise<number | null>;
  /** Semua kurs yang pernah diisi, terbaru di atas. */
  listRates(viewer: Viewer): Promise<MonthlyRate[]>;
  saveRate(viewer: Viewer, input: MonthlyRate): Promise<SaveResult>;
  /** Saldo awal bulan. Selalu null untuk manager. */
  getOpeningBalance(viewer: Viewer, month: string): Promise<number | null>;
  /** Saldo awal pertama yang diisi owner. */
  getFirstBalance(viewer: Viewer): Promise<OpeningBalance | null>;
  saveFirstBalance(viewer: Viewer, input: OpeningBalance): Promise<SaveResult>;
}

/** Semua cara membaca dan menyimpan data. Ada dua isi: Supabase dan data palsu. */
export interface DataSource extends LiveSource, CashSource, WalletSource, PayrollSource, ClosingSource, PeopleSource, PartnerSource, AttendanceSource, ReportSource, OwnScheduleSource, AccessSource, SettingsSource {}
