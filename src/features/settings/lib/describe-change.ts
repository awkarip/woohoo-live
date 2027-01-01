/** Mengubah isi audit log menjadi kalimat. Hanya kolom yang terdaftar di sini yang tampil, jadi kunci webhook tidak ikut. */
import { ROLE_LABELS } from "@/domain/access";
import type { ChangeData, ChangeGroup, ChangeRow } from "@/domain/change-log";
import { RULE_FIELDS } from "@/domain/payroll-rules";
import { formatDate, formatLabel, formatMinutes, formatMonth, formatRupiah, formatUsd } from "@/lib/format";

type Format = (value: unknown) => string;

const text: Format = (v) => String(v);
const number: Format = (v) => Number(v).toLocaleString("id-ID");
const rupiah: Format = (v) => formatRupiah(Number(v));
const usd: Format = (v) => formatUsd(Number(v));
const clock: Format = (v) => formatMinutes(Number(v));
const date: Format = (v) => formatDate(String(v).slice(0, 10));
const month: Format = (v) => formatMonth(String(v).slice(0, 7));
const yesNo: Format = (v) => (v ? "ya" : "tidak");
const count = (unit: string): Format => (v) => `${Array.isArray(v) ? v.length : 0} ${unit}`;
const WORDS: Record<string, string> = {
  ...ROLE_LABELS,
  active: "Aktif", inactive: "Nonaktif", approved: "Disetujui", rejected: "Ditolak", pending: "Menunggu",
  income: "Uang masuk", expense: "Uang keluar", cash: "Kas tunai", bank: "Bank", ewallet: "E-wallet",
  monthly: "Bulanan", daily: "Harian", project: "Per proyek",
  gift: "Koin", sosbuzz: "Saweria", commission: "Komisi agensi",
};
const word: Format = (v) => WORDS[String(v)] ?? formatLabel(String(v));

/** Kolom yang menunjuk data lain. Yang tampil namanya, bukan ID-nya. */
const REFERENCES: Record<string, string> = {
  host_id: "Host", staff_id: "Karyawan", creator_id: "Host luar", agent_id: "Sub agent", parent_id: "Pembina", category_id: "Kategori",
  wallet_id: "Rekening", from_wallet_id: "Dari", from_id: "Dari", to_wallet_id: "Ke", to_id: "Ke",
  account_id: "Akun", payout_account_id: "Akun TikTok", investor_id: "Investor",
};

const COLUMNS: Record<string, [label: string, format: Format]> = {
  name: ["Nama", text], username: ["Username", text], description: ["Keterangan", text],
  date: ["Tanggal", date], transaction_date: ["Tanggal", date], transfer_date: ["Tanggal", date], issue_date: ["Tanggal", date], due_date: ["Jatuh tempo", date],
  type: ["Tipe", word], status: ["Status", word], role: ["Role", word], result: ["Hasil", word], mark: ["Status", word], division: ["Divisi", word], color: ["Warna", word],
  amount: ["Nominal", rupiah], qty: ["Jumlah", number], payee: ["Penerima/pengirim", text], reference: ["Nomor bukti", text],
  payout_kind: ["Jenis uang masuk", word], payout_month: ["Bulan live", month], payout_usd: ["USD", usd], payout_gross: ["Sebelum ditarik", rupiah],
  items: ["Isi nota", count("barang")], receipt_path: ["Foto nota", () => "ada"], has_receipt: ["Foto nota", yesNo],
  group_name: ["Kelompok", text], is_sensitive: ["Hanya owner", yesNo], in_profit_loss: ["Masuk laba rugi", yesNo],
  position: ["Jabatan", text], pay_type: ["Cara digaji", word], rate: ["Tarif", rupiah], usd_rate: ["Kurs", rupiah],
  opening_balance: ["Saldo awal", rupiah], closed_at: ["Tutup buku", () => "sudah"],
  schedule_min: ["Jadwal", clock], check_in_min: ["Jam masuk", clock], start_min: ["Jam masuk", clock], in_min: ["Jam masuk", clock], out_min: ["Jam pulang", clock],
  duration_min: ["Durasi", clock], live_min: ["Durasi", clock], coins: ["Koin", number], diamonds: ["Berlian", number], days: ["Hari", number], usd: ["USD", usd], violation: ["Pelanggaran", text],
  base_override: ["Gaji pokok pengganti", rupiah], saweria: ["Saweria", rupiah], extra_bonus: ["Bonus tambahan", rupiah], tax: ["PPh 21", rupiah],
  advance: ["Kasbon", rupiah], deduction: ["Potongan", rupiah], units: ["Hari kerja", number], commission: ["Komisi", rupiah], paid_on: ["Dibayar", date],
  address: ["Alamat", text], approver: ["Penyetuju slip", text], shifts: ["Pilihan jam", count("shift")],
  reason: ["Alasan", text], review_note: ["Alasan", text], note: ["Catatan", text],
};
const RULE_LABELS = new Map<string, string>(RULE_FIELDS.map((f) => [f.key, f.label]));

/** Saat data baru dibuat atau dihapus, cukup angka pentingnya. */
const SHOWN_WHEN_WHOLE = ["amount", "category_id", "usd_rate", "opening_balance", "coins", "start_min", "mark"];

const SUBJECTS: Record<string, string> = {
  agencies: "Profil", agency_settings: "Profil", members: "Akun login", host_logins: "Akun login",
  hosts: "Host", tiktok_accounts: "Akun TikTok", staff: "Karyawan", creators: "Host luar", agents: "Sub agent", investors: "Investor",
  live_sessions: "Live", live_session_accounts: "Hasil live", session_reviews: "Pemeriksaan live", live_reports: "Laporan host",
  cash_transactions: "Kas", cash_categories: "Kategori kas", wallets: "Rekening", wallet_transfers: "Pindah uang", debts: "Utang piutang",
  exchange_rates: "Kurs", monthly_closings: "Saldo & tutup buku", payslips: "Slip gaji", partner_slips: "Slip host luar",
  payroll_rules: "Aturan gaji", bonus_rules: "Aturan bonus", backstage_results: "Data Backstage",
  attendance_schedules: "Jadwal", attendance_corrections: "Koreksi absen", attendance_pins: "PIN absen", attendance_devices: "Mesin absen", schedule_day_colors: "Warna jadwal",
};

export const CHANGE_MENUS = [
  { value: "all", label: "Semua", tables: [] },
  { value: "cash", label: "Kas & keuangan", tables: ["cash_transactions", "wallet_transfers", "debts", "investors", "monthly_closings", "exchange_rates", "wallets", "cash_categories"] },
  { value: "payroll", label: "Gaji", tables: ["payslips", "partner_slips", "payroll_rules", "bonus_rules", "backstage_results"] },
  { value: "live", label: "Live", tables: ["live_sessions", "live_session_accounts", "session_reviews", "live_reports"] },
  { value: "attendance", label: "Absensi", tables: ["attendance_schedules", "attendance_corrections", "attendance_pins", "attendance_devices", "schedule_day_colors"] },
  { value: "people", label: "Orang & akun", tables: ["hosts", "tiktok_accounts", "staff", "creators", "agents", "members", "host_logins", "agencies", "agency_settings"] },
] as const;

export interface ChangeItem {
  title: string;
  details: string[];
}
export interface ChangeEntry {
  id: number;
  at: string;
  actorId: string | null;
  subject: string;
  verb: string;
  items: ChangeItem[];
}

const isEmpty = (value: unknown) => value === null || value === undefined || value === "";

function column(key: string, names: Map<string, string>): [label: string, format: Format] | undefined {
  const reference = REFERENCES[key];
  return reference ? [reference, (v) => names.get(String(v)) ?? "data lain"] : COLUMNS[key];
}

/** Aturan gaji disimpan dalam satu kolom, jadi dibandingkan per isinya. */
function ruleDetails(before: ChangeData, after: ChangeData): string[] {
  const [old, now] = [before.rules, after.rules].map((rules) => (rules && typeof rules === "object" ? (rules as ChangeData) : {}));
  return Object.keys(now ?? {}).flatMap((key) => {
    const label = RULE_LABELS.get(key);
    return label && old?.[key] !== now?.[key] ? [`${label}: ${isEmpty(old?.[key]) ? "kosong" : number(old?.[key])} → ${number(now?.[key])}`] : [];
  });
}

function detailsOf({ action, before, after }: ChangeRow, names: Map<string, string>): string[] {
  const show = (key: string, value: unknown) => (isEmpty(value) ? "kosong" : (column(key, names)?.[1](value) ?? ""));
  if (action === "UPDATE" && before && after) {
    const changed = Object.keys(after).filter((key) => column(key, names) && JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null));
    return [...changed.map((key) => `${column(key, names)?.[0]}: ${show(key, before[key])} → ${show(key, after[key])}`), ...ruleDetails(before, after)];
  }
  const data = after ?? before ?? {};
  return SHOWN_WHEN_WHOLE.filter((key) => !isEmpty(data[key])).map((key) => `${column(key, names)?.[0]} ${show(key, data[key])}`);
}

function titleOf(row: ChangeRow, names: Map<string, string>, sessions: Map<string, ChangeData>): string {
  const own = row.after ?? row.before ?? {};
  // Hasil akun dan pemeriksaan hanya menyimpan ID livenya. Nama hostnya ada di live itu, kalau ikut terbaca.
  const data = { ...sessions.get(String(own.session_id)), ...own };
  const named = [data.username && `@${String(data.username)}`, data.name, data.description].find((v) => !isEmpty(v));
  if (named) return String(named);
  const person = ["host_id", "staff_id", "creator_id", "agent_id", "account_id", "from_wallet_id", "from_id", "party"].find((key) => !isEmpty(data[key]));
  const who = person && (person === "party" ? String(data.party) : (names.get(String(data[person])) ?? ""));
  const day = data.work_date ?? data.session_date ?? data.report_date ?? data.date ?? data.transfer_date;
  const when = !isEmpty(day) ? date(day) : !isEmpty(data.month) ? month(data.month) : "";
  return [who, when].filter(Boolean).join(", ");
}

const VERBS = { INSERT: "Tambah", UPDATE: "Ubah", DELETE: "Hapus" } as const;

/** Perubahan yang tidak ada artinya untuk pengguna dilewati. */
export function describeChanges(groups: ChangeGroup[], names: Map<string, string>): ChangeEntry[] {
  const sessions = new Map(groups.filter((g) => g.table === "live_sessions").flatMap((g) => g.rows.map((r) => [String((r.after ?? r.before)?.id), r.after ?? r.before ?? {}] as const)));
  return groups.flatMap(({ id, at, actorId, table, action, rows }) => {
    const items = rows
      .map((row) => ({ title: titleOf(row, names, sessions), details: detailsOf(row, names) }))
      .filter((item) => action !== "UPDATE" || item.details.length > 0 || table === "bonus_rules");
    return items.length > 0 ? [{ id, at, actorId, subject: SUBJECTS[table] ?? "Lainnya", verb: VERBS[action], items }] : [];
  });
}

const stamp = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "short" });
/** `1 Jan 2027, 14:05` waktu Jakarta. */
export function formatStamp(at: string): string {
  const [day = "", time = ""] = stamp.format(new Date(at)).split(" ");
  return `${formatDate(day)}, ${time}`;
}
