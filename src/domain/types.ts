export const ROLES = ["owner", "manager", "talent_manager", "production"] as const;
/** Role tim. Host tidak termasuk, karena halamannya sendiri. */
export type Role = (typeof ROLES)[number];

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
  note: string;
}

export interface TiktokAccount {
  id: string;
  code: string;
  username: string;
  status: ActiveStatus;
  note: string;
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

/** Hasil pemeriksaan owner atas satu sesi. */
export interface SessionReview {
  result: "approved" | "rejected";
  note: string;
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
  /** null = belum diperiksa, atau diubah setelah diperiksa. */
  review: SessionReview | null;
}

export interface CashCategory {
  id: string;
  name: string;
  type: CashType;
  /** Kelompok di laporan laba rugi, contoh "Operasional". Boleh kosong. */
  groupName: string;
  isSensitive: boolean;
  /** false untuk modal, pengambilan owner, dan pinjaman. */
  inProfitLoss: boolean;
}

export const WALLET_TYPES = ["cash", "bank", "ewallet"] as const;
export type WalletType = (typeof WALLET_TYPES)[number];
export type WalletStatus = "AKTIF" | "NONAKTIF";

/** Tempat menyimpan uang: kas tunai, bank, atau e-wallet. */
export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  status: WalletStatus;
  /** Rekening utama memegang saldo awal. Tepat satu per agensi. */
  isDefault: boolean;
}

/** Memindah uang antar rekening sendiri. Bukan pemasukan atau pengeluaran. */
export interface WalletTransfer {
  id: string;
  code: string;
  /** yyyy-mm-dd */
  date: string;
  fromId: string;
  toId: string;
  amount: number;
  note: string;
}

/** Gift dan sosbuzz ditarik per akun. Komisi agensi cair sekaligus untuk semua host. */
export const PAYOUT_KINDS = ["gift", "sosbuzz", "commission"] as const;
export type PayoutKind = (typeof PAYOUT_KINDS)[number];

/** Satu barang di nota. */
export interface CashItem {
  name: string;
  qty: number;
  /** Harga satuan. */
  price: number;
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
  walletId: string;
  /** Penerima atau pengirim uang. Boleh kosong. */
  payee: string;
  /** Nomor bukti, contoh nomor transfer. Boleh kosong. */
  reference: string;
  /** Catatan tambahan di luar keterangan. Boleh kosong. */
  note: string;
  /** Tagihan yang dibayar atau dibuat oleh kas ini. */
  debtId: string | null;
  /** yyyy-mm. Bulan live yang dicairkan TikTok, bukan bulan uangnya masuk. */
  payoutMonth: string | null;
  payoutUsd: number | null;
  /** Terisi bersama payoutMonth. null berarti bukan uang dari TikTok. */
  payoutKind: PayoutKind | null;
  /** Angka sebelum ditarik. null kalau tidak dicatat. */
  payoutGross: number | null;
  /** Akun agensi yang gift atau sosbuzz-nya ditarik. */
  payoutAccountId: string | null;
  /** Investor yang menyetor atau menerima uang ini. */
  investorId: string | null;
  /** Isi notanya, boleh kosong. */
  items: CashItem[];
  /** Fotonya dibaca lewat getReceipt. */
  hasReceipt: boolean;
  /** Dibuat saat slip gaji atau bonus dibayar, bukan diketik di Kas. */
  fromSlip: boolean;
}

/** receivable = piutang, payable = hutang, advance = kasbon. */
export const DEBT_KINDS = ["receivable", "payable", "advance"] as const;
export type DebtKind = (typeof DEBT_KINDS)[number];
export type DebtStatus = "AKTIF" | "BATAL";

export interface Debt {
  id: string;
  code: string;
  kind: DebtKind;
  /** Hanya untuk kasbon host. */
  hostId: string | null;
  /** Hanya untuk kasbon karyawan. */
  staffId: string | null;
  /** Nama kalau bukan host atau karyawan. */
  party: string;
  /** yyyy-mm-dd */
  date: string;
  dueDate: string | null;
  amount: number;
  note: string;
  status: DebtStatus;
  /** Semua kas yang menunjuk tagihan ini. */
  movements: CashTransaction[];
}
