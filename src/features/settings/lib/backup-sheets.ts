/** Isi file cadangan. Semua ID diganti nama, supaya tetap terbaca tanpa aplikasi ini. */
import type { MonthlyRate } from "@/data/source";
import { debtPaid, debtRemaining } from "@/domain/debt";
import type { Payslip } from "@/domain/payroll";
import { MARK_CODES, type Schedule } from "@/domain/schedule";
import { divisionLabel, type Staff, type StaffPayslip } from "@/domain/staff";
import type { CashCategory, CashTransaction, Debt, Host, LiveSession, TiktokAccount, Wallet, WalletTransfer } from "@/domain/types";
import type { ExcelColumn, ExcelSheet, ExcelValue } from "@/lib/excel";
import { DEBT_LABELS, formatLabel, formatMinutes, formatMonth, PAY_TYPE_LABELS, PAYOUT_LABELS } from "@/lib/format";

export interface BackupData {
  hosts: Host[];
  accounts: TiktokAccount[];
  staff: Staff[];
  categories: CashCategory[];
  wallets: Wallet[];
  rates: MonthlyRate[];
  debts: Debt[];
  sessions: LiveSession[];
  cash: CashTransaction[];
  transfers: WalletTransfer[];
  schedules: Schedule[];
  payslips: Payslip[];
  staffPayslips: StaffPayslip[];
}

const column = (kind: ExcelColumn["kind"], width: number) => (title: string): ExcelColumn => ({ title, kind, width });
const text = column("text", 22);
const date = column("date", 13);
const whole = column("whole", 12);
const decimal = column("decimal", 12);
const rupiah = column("rupiah", 18);
const duration = column("duration", 12);
const clock = (minutes: number | null) => (minutes === null ? null : formatMinutes(minutes));

export function backupSheets(data: BackupData): ExcelSheet[] {
  const names = new Map([...data.hosts, ...data.staff, ...data.categories, ...data.wallets].map((item) => [item.id, item.name]));
  for (const { id, username } of data.accounts) names.set(id, username);
  const nameOf = (id: string | null) => (id ? (names.get(id) ?? "") : "");
  const sheet = (name: string, columns: ExcelColumn[], rows: ExcelValue[][]): ExcelSheet => ({ name, columns, rows });

  return [
    sheet("Host", ["Kode", "Nama", "Tipe", "Status", "Catatan"].map(text), data.hosts.map((h) => [h.code, h.name, formatLabel(h.type), formatLabel(h.status), h.note])),
    sheet("Akun TikTok", ["Kode", "Username", "Status", "Catatan"].map(text), data.accounts.map((a) => [a.code, a.username, formatLabel(a.status), a.note])),
    sheet(
      "Karyawan",
      [...["Kode", "Nama", "Divisi", "Jabatan", "Cara digaji"].map(text), rupiah("Tarif"), text("Status")],
      data.staff.map((s) => [s.code, s.name, divisionLabel(s.division), s.position, PAY_TYPE_LABELS[s.payType], s.rate, formatLabel(s.status)]),
    ),
    sheet(
      "Live",
      [date("Tanggal"), text("Host"), text("Status"), text("Jadwal"), text("Jam masuk"), text("Akun"), duration("Durasi"), whole("Koin"), decimal("USD"), text("Pelanggaran"), text("Catatan")],
      data.sessions.flatMap((s): ExcelValue[][] => {
        const head = [s.date, nameOf(s.hostId), s.status && formatLabel(s.status), clock(s.scheduleMin), clock(s.checkInMin)];
        if (s.accounts.length === 0) return [[...head, null, null, null, null, null, s.note]];
        return s.accounts.map((a) => [...head, nameOf(a.accountId), a.durationMin, a.coins, a.usd, a.violation, s.note]);
      }),
    ),
    sheet(
      "Jadwal",
      [date("Tanggal"), text("Nama"), text("Jam masuk"), text("Kode")],
      data.schedules.map((s) => [s.date, nameOf(s.personId), clock(s.plan?.startMin ?? null), s.mark ? MARK_CODES[s.mark] : s.plan ? "" : "L"]),
    ),
    sheet(
      "Kas",
      [text("Kode"), date("Tanggal"), text("Jenis"), text("Kategori"), text("Keterangan"), decimal("Jumlah"), rupiah("Nominal"), text("Rekening"), text("Penerima/pengirim"), text("Nomor bukti"), text("Jenis uang masuk"), text("Bulan live"), text("Akun"), text("Catatan")],
      data.cash.map((t) => [
        t.code, t.date, t.type === "income" ? "Uang masuk" : "Uang keluar", nameOf(t.categoryId), t.description, t.qty, t.amount, nameOf(t.walletId), t.payee, t.reference,
        t.payoutKind && PAYOUT_LABELS[t.payoutKind], t.payoutMonth && formatMonth(t.payoutMonth), nameOf(t.payoutAccountId), t.note,
      ]),
    ),
    sheet("Pindah Uang", [text("Kode"), date("Tanggal"), text("Dari"), text("Ke"), rupiah("Nominal"), text("Catatan")], data.transfers.map((t) => [t.code, t.date, nameOf(t.fromId), nameOf(t.toId), t.amount, t.note])),
    sheet(
      "Utang Piutang",
      [text("Kode"), text("Jenis"), text("Nama"), date("Tanggal"), date("Jatuh tempo"), rupiah("Jumlah"), rupiah("Dibayar"), rupiah("Sisa"), text("Catatan")],
      data.debts.map((d) => [d.code, DEBT_LABELS[d.kind], nameOf(d.hostId ?? d.staffId) || d.party, d.date, d.dueDate, d.amount, debtPaid(d), debtRemaining(d), d.status === "BATAL" ? `Batal. ${d.note}` : d.note]),
    ),
    sheet(
      "Slip Dibayar",
      [text("Bulan"), text("Nama"), rupiah("Gaji kotor"), rupiah("Potongan"), rupiah("Gaji bersih"), date("Dibayar"), text("Catatan")],
      [...data.payslips.map((p) => ({ ...p, personId: p.hostId })), ...data.staffPayslips.map((p) => ({ ...p, personId: p.staffId }))].flatMap(({ personId, month, paid, input }): ExcelValue[][] =>
        paid ? [[formatMonth(month), nameOf(personId), paid.amounts.gross, paid.amounts.deductions, paid.amounts.net, paid.date, input.note]] : [],
      ),
    ),
    sheet("Kurs", [text("Berlaku sejak"), rupiah("Kurs USD")], data.rates.map((r) => [formatMonth(r.month), r.rate])),
  ];
}
