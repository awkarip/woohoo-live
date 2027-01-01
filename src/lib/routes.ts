/**
 * Semua alamat halaman. Kode lain memakai ini, bukan menulis alamatnya sendiri.
 * Untuk mengganti alamat, ubah di sini dan ganti nama foldernya di src/app.
 */
export const ROUTES = {
  overview: "/overview",
  /** Halaman pertama setelah login. Owner dan host diteruskan ke halamannya masing-masing. */
  mySchedule: "/my-schedule",
  sessions: "/sessions",
  /** Pemeriksaan laporan host oleh tim. */
  sessionReports: "/sessions/reports",
  sessionReportPhoto: "/sessions/reports/photo",
  recap: "/recap",
  recapExport: "/recap/export",
  cash: "/cash",
  cashIncome: "/cash/income",
  cashExpense: "/cash/expense",
  cashBackstage: "/cash/backstage",
  cashExport: "/cash/export",
  cashReceipt: "/cash/receipt",
  finance: "/finance",
  financeLedger: "/finance/ledger",
  financeProfit: "/finance/profit",
  financeIncome: "/finance/income",
  financeExpense: "/finance/expense",
  financeHosts: "/finance/hosts",
  financePayout: "/finance/payout",
  financeDebts: "/finance/debts",
  financeInvestors: "/finance/investors",
  financeClosing: "/finance/closing",
  financeExport: "/finance/export",
  payroll: "/payroll",
  payrollExport: "/payroll/export",
  attendance: "/attendance",
  attendanceSchedule: "/attendance/schedule",
  attendanceExport: "/attendance/export",
  roster: "/roster",
  settings: "/settings",
  settingsRules: "/settings/rules",
  settingsAccess: "/settings/access",
  settingsCompany: "/settings/company",
  settingsHistory: "/settings/history",
  settingsExport: "/settings/export",
  /** Dipanggil mesin absensi, bukan orang. */
  fingerspotWebhook: "/webhook/fingerspot",
  /** Halaman khusus host. */
  report: "/report",
  reportNew: "/report/new",
  login: "/login",
  noAccess: "/no-access",
} as const;

export const receiptUrl = (cashId: string): string => `${ROUTES.cashReceipt}/${encodeURIComponent(cashId)}`;

/** Halaman tim untuk memeriksa satu laporan. */
export const reviewUrl = (reportId: string): string => `${ROUTES.sessionReports}/${encodeURIComponent(reportId)}`;
export const reportPhotoUrl = (reportId: string, kind: string): string => `${ROUTES.sessionReportPhoto}/${encodeURIComponent(reportId)}/${kind}`;
/** Halaman host untuk memperbaiki laporan yang ditolak. */
export const reportEditUrl = (reportId: string): string => `${ROUTES.report}/${encodeURIComponent(reportId)}`;
