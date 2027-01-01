/** Format tampilan bahasa Indonesia. */
import type { CashIssue } from "@/domain/cash-check";
import type { PayoutKind } from "@/domain/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const whole = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

export const formatNumber = (value: number): string => whole.format(Math.round(value));

export const WALLET_TYPE_LABELS = { cash: "Kas tunai", bank: "Bank", ewallet: "E-wallet" } as const;

/** Kenapa pembagian komisi agensi belum lengkap. */
export const COMMISSION_PROBLEMS = {
  "not-received": "Rincian komisi host luar sudah diisi, tapi komisinya belum dicatat di Keuangan > Pencairan.",
  "no-detail": "Rincian komisi host luar belum diisi, jadi semua komisi masih dihitung ke akun agensi.",
  "too-large": "Rincian komisi host luar lebih besar dari komisi yang cair. Periksa lagi angkanya.",
} as const;

export const PAY_TYPE_LABELS = { monthly: "Bulanan", daily: "Harian", project: "Per proyek" } as const;

export const DEBT_LABELS = { receivable: "Piutang", payable: "Hutang", advance: "Kasbon" } as const;

export const formatUsd = (value: number): string =>
  `$${value.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Isian desimal di form, contoh `12,5`. */
export const formatDecimalInput = (value: number): string => String(value).replace(".", ",");

export const formatPercent = (value: number): string => `${value.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

export const formatRupiah = (value: number): string =>
  `${Math.round(value) < 0 ? "-" : ""}Rp${formatNumber(Math.abs(value))}`;

/** Nama kelompok dari spreadsheet sering huruf besar semua. `BIAYA TETAP` menjadi `Biaya tetap`. */
export const calmName = (name: string): string => (name.length > 4 && name === name.toUpperCase() ? name.charAt(0) + name.slice(1).toLowerCase() : name);

/** `Rp39,6 jt`, untuk grafik dan ringkasan. */
export function formatRupiahShort(value: number): string {
  const size = Math.abs(value);
  const [divider, unit] = size >= 1e9 ? [1e9, " M"] : size >= 1e6 ? [1e6, " jt"] : size >= 1e3 ? [1e3, " rb"] : [1, ""];
  return `${value < 0 ? "-" : ""}Rp${(size / divider).toLocaleString("id-ID", { maximumFractionDigits: 1 })}${unit}`;
}

/** Menit menjadi `8:05`. Durasi boleh lebih dari 24 jam. */
export const formatMinutes = (minutes: number): string =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

/** Jam yang belum ada ditulis `-`. */
export const formatMinutesOrDash = (minutes: number | null | undefined): string => (minutes === null || minutes === undefined ? "-" : formatMinutes(minutes));

/** Untuk slip, supaya tidak dibaca sebagai jam: `3 jam 17 menit`. */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && `${hours} jam`, (rest > 0 || hours === 0) && `${rest} menit`].filter(Boolean).join(" ");
}

/** Jam bulat ditulis pendek: `9-17`, `18:10-2:10`, atau `9` kalau jam pulangnya tidak ditentukan. */
export const formatPlan = ({ startMin, endMin }: { startMin: number; endMin: number | null }): string =>
  [startMin, endMin].flatMap((m) => (m === null ? [] : [formatMinutes(m).replace(/:00$/, "")])).join("-");

export function formatDay(date: string): string {
  return `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
}

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
export const formatWeekday = (date: string): string => WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? "";

const LONG_WEEKDAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const formatWeekdayLong = (date: string): string => LONG_WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? "";

export const formatDate = (date: string): string => `${formatDay(date)} ${date.slice(0, 4)}`;

/** `2026-12` menjadi `Des 2026`. */
export const formatMonth = (month: string): string => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

/** `2026-12` menjadi `Desember 2026`. */
export const formatMonthLong = (month: string): string =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

/** `TANPA KETERANGAN` menjadi `Tanpa keterangan`. */
export const formatLabel = (value: string): string => value.charAt(0) + value.slice(1).toLowerCase();

/** Keterangan kas yang ditulis otomatis. */
export const PAYOUT_DESCRIPTIONS: Record<PayoutKind, string> = { gift: "Tarik koin", sosbuzz: "Tarik Saweria", commission: "Pendapatan agency" };

export const CASH_ISSUE_LABELS: Record<CashIssue, string> = { source: "Asal uang belum jelas", type: "Jenis tidak cocok", duplicate: "Mungkin tercatat dobel", zero: "Nominal kosong" };
/** Cara memperbaikinya. */
export const CASH_ISSUE_HINTS: Record<CashIssue, string> = {
  source: "Klik Ubah, lalu pilih jenis uang masuk dan akunnya, atau isi pengirimnya.",
  type: "Kategorinya uang keluar tapi tercatat masuk, atau sebaliknya. Klik Ubah, lalu betulkan kategori atau jenisnya.",
  duplicate: "Tanggal, nominal, dan keterangannya sama. Kalau memang dua transaksi, isi nomor buktinya.",
  zero: "Isi nominalnya.",
};

/** Istilahnya sama dengan spreadsheet Woohoo. Koin dan sosbuzz ditarik per akun, agency cair sekaligus dari TikTok. */
export const PAYOUT_LABELS: Record<PayoutKind, string> = { gift: "Pendapatan koin", sosbuzz: "Pendapatan Saweria (sosbuzz)", commission: "Pendapatan agency" };
