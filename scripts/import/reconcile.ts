/**
 * Membandingkan isi database dengan file asal lewat tiga cara yang tidak saling bergantung:
 * 1. setiap baris, kolom demi kolom;
 * 2. total per bulan, yang dijumlahkan langsung dari sel Excel;
 * 3. angka asli di tab Cek Total, kalau ada.
 * Total di sisi database memakai rumus yang sama dengan halaman aplikasi.
 */
import { shiftMonth } from "../../src/domain/calendar";
import { netCash, openingBalanceFor, rateForMonth, revenueRupiah, sumCash, type OpeningBalance } from "../../src/domain/finance";
import { buildRecap, recapTotals } from "../../src/domain/recap";
import type { CashCategory, CashTransaction, Host, LiveSession, TiktokAccount } from "../../src/domain/types";
import { excelDate, type ImportData } from "./convert";
import type { Row, Workbook } from "../../src/lib/read-workbook";

export interface Snapshot {
  hosts: Host[];
  accounts: TiktokAccount[];
  categories: CashCategory[];
  sessions: LiveSession[];
  cash: CashTransaction[];
  rates: { month: string; rate: number }[];
  opening: OpeningBalance | null;
}

export interface Check {
  label: string;
  expected: number;
  actual: number;
}

export interface Reconciliation {
  checks: Check[];
  /** Baris yang isinya berbeda, hilang, atau tidak ada di file. Hanya menyebut kode, bukan nama. */
  differences: string[];
}

const MONTHS = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"];
const numberIn = (row: Row, column: string): number => {
  const value = row.cells[column];
  return typeof value === "number" ? value : 0;
};
const sumRows = (rows: Row[], value: (row: Row) => number): number => rows.reduce((total, row) => total + value(row), 0);
const toMinutes = (days: number): number => Math.round(days * 1440);

export const isClean = ({ checks, differences }: Reconciliation): boolean =>
  differences.length === 0 && checks.every((check) => Math.abs(check.expected - check.actual) < 0.005);

export function reconcile(workbook: Workbook, data: ImportData, db: Snapshot): Reconciliation {
  return { checks: [...monthlyChecks(workbook, db), ...originalChecks(workbook, db)], differences: compareRows(data, db) };
}

function monthlyChecks(workbook: Workbook, db: Snapshot): Check[] {
  const monthOfRow = (row: Row) => excelDate(numberIn(row, "B")).slice(0, 7);
  const sessionRows = (workbook.get("Sesi") ?? []).filter((row) => typeof row.cells.B === "number");
  const cashRows = (workbook.get("Kas") ?? []).filter((row) => typeof row.cells.B === "number");
  const months = [...new Set([...sessionRows, ...cashRows].map(monthOfRow))].sort();

  return months.flatMap((month) => {
    const raw = sessionRows.filter((row) => monthOfRow(row) === month);
    const rawCash = cashRows.filter((row) => monthOfRow(row) === month);
    const sessions = db.sessions.filter((s) => s.date.startsWith(month));
    const cash = db.cash.filter((t) => t.date.startsWith(month));
    const totals = recapTotals(buildRecap(sessions, "host"));
    const byAccount = recapTotals(buildRecap(sessions, "account"));
    const cashOf = (type: string) => sumRows(rawCash, (row) => (row.cells.E === type ? numberIn(row, "F") * numberIn(row, "G") : 0));
    const coins = sumRows(raw, (row) => numberIn(row, "J") + numberIn(row, "N"));
    const check = (label: string, expected: number, actual: number): Check => ({ label: `${month} ${label}`, expected, actual });
    return [
      check("baris sesi", raw.length, sessions.length),
      check("hadir", raw.filter((row) => row.cells.F === "HADIR").length, totals.present),
      check("koin", coins, totals.coins),
      check("koin di rekap akun", coins, byAccount.coins),
      check("durasi (menit)", toMinutes(sumRows(raw, (row) => numberIn(row, "I") + numberIn(row, "M"))), totals.durationMin),
      check("USD", sumRows(raw, (row) => numberIn(row, "L") + numberIn(row, "P")), totals.usd),
      check("transaksi kas", rawCash.length, cash.length),
      check("kas masuk", cashOf("Pemasukan"), sumCash(cash, "income")),
      check("kas keluar", cashOf("Pengeluaran"), sumCash(cash, "expense")),
    ];
  });
}

/** Tab Cek Total menyimpan angka yang disalin dari file kerja Woohoo, sebelum dirapikan. */
function originalChecks(workbook: Workbook, db: Snapshot): Check[] {
  const rows = workbook.get("Cek Total") ?? [];
  const title = /(\p{L}+) (\d{4})/u.exec(String(rows[0]?.cells.A ?? "").toLowerCase().replace(/^cek total migrasi /, ""));
  const monthNumber = MONTHS.indexOf(title?.[1] ?? "") + 1;
  if (!title || monthNumber === 0) return [];
  const month = `${title[2]}-${String(monthNumber).padStart(2, "0")}`;

  const sessions = db.sessions.filter((s) => s.date.startsWith(month));
  const cash = db.cash.filter((t) => t.date.startsWith(month));
  const byHost = buildRecap(sessions, "host");
  const totals = recapTotals(byHost);
  const rate = rateForMonth(Object.fromEntries(db.rates.map((r) => [r.month, r.rate])), month) ?? 0;
  const closing = db.opening ? openingBalanceFor(shiftMonth(month, 1), db.opening, db.cash) : null;
  const actuals: Record<string, number> = {
    "Total koin": totals.coins,
    "Total durasi": totals.durationMin,
    "Hari hadir": totals.present,
    Terlambat: totals.lateMin,
    "Diterima (Rp)": revenueRupiah(totals.usd, rate),
    "Jumlah baris": sessions.length,
    "Pemasukan kas": sumCash(cash, "income"),
    "Pengeluaran kas": sumCash(cash, "expense"),
    "Saldo akhir": closing ?? netCash(cash),
  };
  const inDays = new Set(["Total durasi", "Terlambat"]);
  const hosts = new Map(db.hosts.map((h) => [h.name, h]));

  return rows.flatMap((row): Check[] => {
    const label = String(row.cells.A ?? "");
    const expected = row.cells.B;
    if (typeof expected !== "number") return [];
    const actual = actuals[label];
    if (actual !== undefined) {
      return [{ label: `Cek Total: ${label}`, expected: inDays.has(label) ? toMinutes(expected) : expected, actual }];
    }
    const host = hosts.get(label);
    const coins = byHost.find((r) => r.key === host?.id)?.coins ?? 0;
    return [{ label: `Cek Total: koin ${host?.code ?? "host tidak dikenal"}`, expected, actual: coins }];
  });
}

function compareRows(data: ImportData, db: Snapshot): string[] {
  const hostCodes = new Map(db.hosts.map((h) => [h.id, h.code]));
  const accountCodes = new Map(db.accounts.map((a) => [a.id, a.code]));
  const categoryNames = new Map(db.categories.map((c) => [c.id, c.name]));

  const pairs: [string, Map<string, unknown>, Map<string, unknown>][] = [
    [
      "host",
      new Map(data.hosts.map((h) => [h.code, [h.name, h.type, h.status]])),
      new Map(db.hosts.map((h) => [h.code, [h.name, h.type, h.status]])),
    ],
    [
      "akun",
      new Map(data.accounts.map((a) => [a.code, [a.username, a.status]])),
      new Map(db.accounts.map((a) => [a.code, [a.username, a.status]])),
    ],
    [
      "kategori",
      new Map(data.categories.map((c) => [c.name, [c.type, c.is_sensitive]])),
      new Map(db.categories.map((c) => [c.name, [c.type, c.isSensitive]])),
    ],
    [
      "sesi",
      new Map(
        data.sessions.map((s) => [
          s.code,
          [s.session_date, s.host_code, s.status, s.schedule_min, s.check_in_min, s.note,
            s.accounts.map((a) => [a.slot, a.account_code, a.duration_min, a.coins, a.usd, a.violation])],
        ]),
      ),
      new Map(
        db.sessions.map((s) => [
          s.code,
          [s.date, hostCodes.get(s.hostId), s.status, s.scheduleMin, s.checkInMin, s.note,
            s.accounts.map((a) => [a.slot, a.accountId && accountCodes.get(a.accountId), a.durationMin, a.coins, a.usd, a.violation])],
        ]),
      ),
    ],
    [
      "kas",
      new Map(data.cash.map((k) => [k.code, [k.transaction_date, k.description, k.category_name, k.type, k.qty, k.amount]])),
      new Map(db.cash.map((t) => [t.code, [t.date, t.description, categoryNames.get(t.categoryId), t.type, t.qty, t.amount]])),
    ],
    [
      "kurs",
      new Map(data.rates.map((r) => [r.month.slice(0, 7), r.usd_rate])),
      new Map(db.rates.map((r) => [r.month, r.rate])),
    ],
    [
      "saldo awal",
      new Map(data.opening ? [[data.opening.month.slice(0, 7), data.opening.amount]] : []),
      new Map(db.opening ? [[db.opening.month, db.opening.amount]] : []),
    ],
  ];

  return pairs.flatMap(([kind, file, stored]) => {
    // Nama kategori aman ditampilkan. Selain itu kuncinya berupa kode atau bulan.
    const changed = [...file].flatMap(([key, value]) => {
      if (!stored.has(key)) return [`${kind} ${key} tidak ada di database`];
      return JSON.stringify(stored.get(key)) === JSON.stringify(value) ? [] : [`${kind} ${key} berbeda dari file`];
    });
    const extra = [...stored.keys()].filter((key) => !file.has(key)).map((key) => `${kind} ${key} tidak ada di file`);
    return [...changed, ...extra];
  });
}
