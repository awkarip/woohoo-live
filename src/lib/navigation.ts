/** Isi menu samping. Nama halaman di judul diambil dari sini, supaya selalu sama dengan menunya. */
import type { IconName } from "@/components/Icon";
import { can, type Area } from "@/domain/access";
import { isDate, isMonth, monthOf } from "@/domain/calendar";
import type { Role } from "@/domain/types";
import { ROUTES } from "./routes";
import { hrefWith } from "./search-params";

export interface NavItem {
  label: string;
  path: string;
  /** Pilihan di URL yang membedakan halaman ini dengan saudaranya. Yang pertama di grup adalah bawaannya. */
  param?: { key: string; value: string };
  /** Tanggal atau bulan yang sedang dibuka ikut terbawa. */
  carries?: "date" | "month";
  /** Kalau lebih sempit dari grupnya. */
  area?: Area;
}

export interface NavSection {
  key: string;
  label: string;
  icon: IconName;
  area: Area;
  /** Satu isi berarti menu biasa tanpa submenu. */
  items: [NavItem, ...NavItem[]];
}

const pages = (path: string, key: string, carries: NavItem["carries"], labels: Record<string, string>): NavItem[] =>
  Object.entries(labels).map(([value, label]) => ({ label, path, param: { key, value }, carries }));

const section = (key: string, label: string, icon: IconName, area: Area, items: NavItem[]): NavSection => {
  const [first, ...rest] = items;
  if (!first) throw new Error(`Menu ${label} kosong.`);
  return { key, label, icon, area, items: [first, ...rest] };
};

export const NAV: NavSection[] = [
  section("me", "Jadwal saya", "calendar", "own", [{ label: "Jadwal saya", path: ROUTES.mySchedule }]),
  section("overview", "Beranda", "home", "live", [{ label: "Beranda", path: ROUTES.overview, carries: "month" }]),
  section("sessions", "Input Live", "live", "live", [{ label: "Input Live", path: ROUTES.sessions, carries: "date" }]),
  section("attendance", "Absensi", "clock", "attendance", [
    ...pages(ROUTES.attendance, "tab", "date", { day: "Harian" }),
    { label: "Jadwal", path: ROUTES.attendanceSchedule, carries: "date" },
    ...pages(ROUTES.attendance, "tab", "month", { month: "Rekap" }),
    { label: "Mesin & PIN", path: ROUTES.attendance, param: { key: "tab", value: "setup" }, area: "finance" },
  ]),
  section("recap", "Rekap Live", "chart", "live", pages(ROUTES.recap, "view", "month", { host: "Per host", account: "Per akun", day: "Per hari", violation: "Pelanggaran" })),
  section("cash", "Kas", "wallet", "cash", [
    { label: "Semua transaksi", path: ROUTES.cash, carries: "month" },
    { label: "Uang keluar", path: ROUTES.cashExpense, carries: "month" },
    { label: "Uang masuk", path: ROUTES.cashIncome, carries: "month" },
    { label: "Data Backstage", path: ROUTES.cashBackstage, carries: "month", area: "finance" },
  ]),
  section(
    "finance",
    "Keuangan",
    "book",
    "finance",
    [
      { label: "Ringkasan", path: ROUTES.finance, carries: "month" },
      { label: "Laba rugi", path: ROUTES.financeProfit, carries: "month" },
      { label: "Pendapatan", path: ROUTES.financeIncome, carries: "month" },
      { label: "Biaya", path: ROUTES.financeExpense, carries: "month" },
      { label: "Hasil per host", path: ROUTES.financeHosts, carries: "month" },
      { label: "Buku kas", path: ROUTES.financeLedger, carries: "month" },
      { label: "Pencairan", path: ROUTES.financePayout, carries: "month" },
      { label: "Utang piutang", path: ROUTES.financeDebts, carries: "month" },
      { label: "Investor", path: ROUTES.financeInvestors, carries: "month" },
      { label: "Tutup buku", path: ROUTES.financeClosing, carries: "month" },
    ],
  ),
  section("payroll", "Gaji", "pay", "finance", pages(ROUTES.payroll, "tab", "month", { host: "Host", staff: "Karyawan", creator: "Host luar", agent: "Sub agent" })),
  section("roster", "Host & Akun", "people", "live", pages(ROUTES.roster, "view", undefined, { hosts: "Host", accounts: "Akun TikTok" })),
  section("settings", "Pengaturan", "settings", "finance", [
    { label: "Umum", path: ROUTES.settings },
    { label: "Perusahaan", path: ROUTES.settingsCompany },
    { label: "Aturan gaji & bonus", path: ROUTES.settingsRules },
    { label: "Akun & role", path: ROUTES.settingsAccess },
    { label: "Riwayat perubahan", path: ROUTES.settingsHistory },
  ]),
];

/** Menu yang boleh dilihat. Halamannya sendiri tetap memeriksa hak akses. */
export const navFor = (role: Role): NavSection[] =>
  NAV.filter((s) => can(role, s.area)).map((s) => {
    const [first, ...rest] = s.items;
    return { ...s, items: [first, ...rest.filter((item) => can(role, item.area ?? s.area))] };
  });

const isUnder = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

/** Halaman yang sedang dibuka. Pilihan yang tidak dikenal dianggap yang pertama, sama seperti di halamannya. */
export function findActive(sections: NavSection[], pathname: string, params: URLSearchParams): { section: NavSection; item: NavItem } | null {
  const matches = sections.flatMap((s) => s.items.filter((item) => isUnder(pathname, item.path)).map((item) => ({ section: s, item })));
  // Alamat terpanjang menang: /attendance/schedule juga diawali /attendance.
  const longest = Math.max(0, ...matches.map(({ item }) => item.path.length));
  const closest = matches.filter(({ item }) => item.path.length === longest);
  return closest.find(({ item }) => item.param && params.get(item.param.key) === item.param.value) ?? closest[0] ?? null;
}

export function navHref(item: NavItem, params: URLSearchParams): string {
  const date = params.get("date") ?? "";
  const month = params.get("month") ?? "";
  const query: Record<string, string> = {};
  if (item.param) query[item.param.key] = item.param.value;
  if (item.carries === "date" && isDate(date)) query.date = date;
  if (item.carries === "month" && isMonth(month)) query.month = month;
  else if (item.carries === "month" && isDate(date)) query.month = monthOf(date);
  return Object.keys(query).length > 0 ? hrefWith(item.path, query) : item.path;
}

/** Judul halaman di dalam grup, contoh `pageTitle("payroll", "staff")`. */
export function pageTitle(key: string, value: string): { section?: string; title: string } {
  const found = NAV.find((s) => s.key === key);
  const item = found?.items.find((i) => (i.param ? i.param.value === value : i.path.endsWith(`/${value}`)));
  return { section: found?.label, title: item?.label ?? "" };
}
