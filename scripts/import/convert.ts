/**
 * Mengubah tab WOOHOO MASTER menjadi bentuk yang diterima function import_agency_data.
 * Data yang janggal tetap masuk apa adanya dan ditandai needs_review. Yang tidak bisa dibaca
 * atau menunjuk ke kode yang tidak ada menggagalkan seluruh impor.
 */
import { SESSION_STATUSES, type CashType, type HostType, type ActiveStatus, type SessionStatus } from "../../src/domain/types";
import { rateChanges } from "../../src/domain/rate";
import { HOST_TYPES } from "../../src/domain/roster";
import type { CellValue, Row, Workbook } from "../../src/lib/read-workbook";

export interface ImportAccountResult {
  slot: 1 | 2;
  account_code: string | null;
  duration_min: number | null;
  coins: number;
  usd: number;
  violation: string;
}

export interface ImportSession {
  code: string;
  session_date: string;
  host_code: string;
  status: SessionStatus | null;
  schedule_min: number | null;
  check_in_min: number | null;
  note: string;
  needs_review: boolean;
  original_account: string | null;
  source_row: number | null;
  accounts: ImportAccountResult[];
}

export interface ImportCash {
  code: string;
  transaction_date: string;
  description: string;
  category_name: string;
  type: CashType;
  qty: number;
  amount: number;
  note: string;
  needs_review: boolean;
  source_row: number | null;
}

export interface ImportData {
  hosts: { code: string; name: string; type: HostType; status: ActiveStatus; note: string }[];
  accounts: { code: string; username: string; status: ActiveStatus; note: string }[];
  categories: { name: string; type: CashType; group_name: string; is_sensitive: boolean }[];
  sessions: ImportSession[];
  cash: ImportCash[];
  rates: { month: string; usd_rate: number }[];
  opening: { month: string; amount: number } | null;
}

const DAY = 1440;
const STATUSES: ActiveStatus[] = ["AKTIF", "NONAKTIF", "PERLU KONFIRMASI"];
/** Kategori yang tidak boleh dilihat manager. Kasbon ikut disembunyikan sesuai asumsi di README. */
const SENSITIVE = /gaji|kasbon/i;

/** 46296 menjadi 2026-10-01. Excel menghitung hari sejak 30 Desember 1899. */
export function excelDate(serial: number): string {
  return new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000).toISOString().slice(0, 10);
}

class Reader {
  constructor(
    private readonly sheet: string,
    private readonly row: Row,
    private readonly problems: string[],
  ) {}

  fail(message: string): void {
    this.problems.push(`${this.sheet} baris ${this.row.number}: ${message}`);
  }
  private get(column: string): CellValue | undefined {
    return this.row.cells[column];
  }
  text(column: string): string {
    return String(this.get(column) ?? "").trim();
  }
  number(column: string): number | null {
    const value = this.get(column);
    if (value === undefined || value === "") return null;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    this.fail(`kolom ${column} harus angka.`);
    return null;
  }
  whole(column: string): number | null {
    const value = this.number(column);
    if (value !== null && !Number.isInteger(value)) this.fail(`kolom ${column} harus bilangan bulat.`);
    return value;
  }
  date(column: string): string {
    const value = this.number(column);
    if (value === null) this.fail(`kolom ${column} harus tanggal.`);
    return excelDate(value ?? 0);
  }
  /** Pecahan hari menjadi menit. Yang tidak pas ke menit ditolak, karena pembulatan bisa mengubah total. */
  minutes(column: string): number | null {
    const value = this.number(column);
    if (value === null) return null;
    const minutes = Math.round(value * DAY);
    if (Math.abs(value * DAY - minutes) > 0.001) this.fail(`kolom ${column} tidak pas ke menit.`);
    return minutes;
  }
  option<T extends string>(column: string, options: readonly T[]): T {
    const value = this.text(column);
    const found = options.find((option) => option === value);
    if (!found) this.fail(`kolom ${column} berisi pilihan yang tidak dikenal.`);
    return found ?? (options[0] as T);
  }
  cashType(column: string): CashType {
    return this.option(column, ["Pemasukan", "Pengeluaran"]) === "Pemasukan" ? "income" : "expense";
  }
  violation(column: string): string {
    const value = this.get(column);
    // Sebagian file menyimpan 39% sebagai angka 0,39.
    return typeof value === "number" ? `${String(Number((value * 100).toFixed(2))).replace(".", ",")}%` : this.text(column);
  }
}

export function convertWorkbook(workbook: Workbook): ImportData {
  const problems: string[] = [];
  /** Baris berisi data, tanpa judul. Kolom A adalah kode atau nama. */
  const read = <T>(sheet: string, header: string, convert: (reader: Reader) => T): T[] => {
    const rows = workbook.get(sheet);
    if (rows?.[0]?.cells.A !== header) throw new Error(`Tab ${sheet} tidak ada atau susunannya berbeda.`);
    return rows.slice(1).filter((row) => row.cells.A !== undefined).map((row) => convert(new Reader(sheet, row, problems)));
  };

  const hosts = read("Host", "ID Host", (r) => ({
    code: r.text("A"),
    name: r.text("B"),
    type: r.option("C", HOST_TYPES),
    status: r.option("D", STATUSES),
    note: r.text("E"),
  }));
  const accounts = read("Akun", "ID Akun", (r) => ({
    code: r.text("A"),
    username: r.text("B"),
    status: r.option("C", STATUSES),
    note: r.text("D"),
  }));
  const categories = read("Kategori", "Kategori", (r) => ({
    name: r.text("A"),
    type: r.cashType("B"),
    group_name: r.text("C"),
    is_sensitive: SENSITIVE.test(r.text("A")),
  }));

  const flagged = new Set((workbook.get("Detail Cek") ?? []).map((row) => String(row.cells.A ?? "")));
  const hostCodes = new Set(hosts.map((h) => h.code));
  const accountCodes = new Set(accounts.map((a) => a.code));
  const categoryNames = new Set(categories.map((c) => c.name));

  const accountResult = (r: Reader, slot: 1 | 2, columns: [string, string, string, string, string]) => {
    const [account, duration, coins, violation, usd] = columns;
    const code = r.text(account) || null;
    if (code && !accountCodes.has(code)) r.fail(`akun ${code} tidak ada di tab Akun.`);
    const result: ImportAccountResult = {
      slot,
      account_code: code,
      duration_min: r.minutes(duration),
      coins: r.whole(coins) ?? 0,
      usd: r.number(usd) ?? 0,
      violation: r.violation(violation),
    };
    const isEmpty = !code && result.duration_min === null && !result.coins && !result.usd && !result.violation;
    return isEmpty ? [] : [result];
  };

  const sessions = read("Sesi", "ID Sesi", (r): ImportSession => {
    const code = r.text("A");
    const host = r.text("C");
    if (!hostCodes.has(host)) r.fail(`host ${host || "kosong"} tidak ada di tab Host.`);
    const status = r.text("F") ? r.option("F", SESSION_STATUSES) : null;
    const checkIn = r.minutes("H");
    const results = [...accountResult(r, 1, ["D", "I", "J", "K", "L"]), ...accountResult(r, 2, ["E", "M", "N", "O", "P"])];
    const hasCoins = results.some((a) => a.coins > 0);
    const isIncomplete =
      status === null ||
      (status === "HADIR" && (checkIn === null || !results.some((a) => a.duration_min))) ||
      (status !== "HADIR" && hasCoins) ||
      results.some((a) => a.coins > 0 && !a.account_code);
    return {
      code,
      session_date: r.date("B"),
      host_code: host,
      status,
      schedule_min: clock(r.minutes("G")),
      check_in_min: clock(checkIn),
      note: r.text("Q"),
      needs_review: isIncomplete || flagged.has(code),
      original_account: r.text("R") || null,
      source_row: r.whole("S"),
      accounts: results,
    };
  });

  const cash = read("Kas", "ID Kas", (r): ImportCash => {
    const code = r.text("A");
    const category = r.text("D");
    if (!categoryNames.has(category)) r.fail("kategori tidak ada di tab Kategori.");
    const amount = r.whole("G");
    return {
      code,
      transaction_date: r.date("B"),
      description: r.text("C"),
      category_name: category,
      type: r.cashType("E"),
      qty: r.number("F") ?? 1,
      amount: amount ?? 0,
      note: r.text("J"),
      needs_review: !amount || flagged.has(code),
      source_row: r.whole("I"),
    };
  });

  checkUnique(problems, "Host", hosts.map((h) => h.code));
  checkUnique(problems, "Akun", accounts.map((a) => a.code));
  checkUnique(problems, "Sesi", sessions.map((s) => s.code));
  checkUnique(problems, "Kas", cash.map((k) => k.code));
  checkUnique(problems, "Sesi per host dan tanggal", sessions.map((s) => `${s.host_code} ${s.session_date}`));
  const settings = readSettings(workbook, problems);
  if (problems.length > 0) {
    const shown = problems.slice(0, 20).join("\n- ");
    throw new Error(`${problems.length} masalah membuat file ini tidak bisa diimpor:\n- ${shown}`);
  }
  return { hosts, accounts, categories, sessions, cash, ...settings };
}

/** Jam 24:00 sama dengan 0:00. */
const clock = (minutes: number | null): number | null => (minutes === null ? null : minutes % DAY);

function checkUnique(problems: string[], label: string, keys: string[]): void {
  const seen = new Set<string>();
  for (const key of keys) {
    if (seen.has(key)) problems.push(`${label}: ${key} muncul lebih dari sekali.`);
    seen.add(key);
  }
}

/** Tab Pengaturan: G bulan, H saldo awal, I kurs per bulan. File lama hanya punya satu kurs di B5. */
function readSettings(workbook: Workbook, problems: string[]): Pick<ImportData, "rates" | "opening"> {
  const rows = workbook.get("Pengaturan") ?? [];
  const months = rows
    .filter((row) => row.number >= 5 && typeof row.cells.G === "number")
    .map((row) => {
      const r = new Reader("Pengaturan", row, problems);
      return { month: `${r.date("G").slice(0, 7)}-01`, opening: r.whole("H"), rate: r.number("I") };
    })
    .sort((a, b) => a.month.localeCompare(b.month));

  const single = rows.find((row) => row.number === 5)?.cells.B;
  // Sheet mengisi kurs yang sama sampai bertahun-tahun ke depan. Kalau semuanya ikut, kurs baru hanya berlaku sebulan.
  const rates = rateChanges(months.flatMap(({ month, rate }) => (rate ? [{ month, rate }] : [])))
    .toReversed()
    .map(({ month, rate }) => ({ month, usd_rate: rate }));
  const [first] = months;
  if (rates.length === 0 && first && typeof single === "number") rates.push({ month: first.month, usd_rate: single });
  if (rates.length === 0) problems.push("Pengaturan: kurs tidak ditemukan.");
  // Hanya saldo bulan pertama yang dipakai. Bulan berikutnya dihitung dari transaksi.
  const opening = first && first.opening !== null ? { month: first.month, amount: first.opening } : null;
  if (!opening) problems.push("Pengaturan: saldo awal bulan pertama tidak ditemukan.");
  return { rates, opening };
}
