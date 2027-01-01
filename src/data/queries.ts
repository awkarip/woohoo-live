/** Satu-satunya pintu halaman untuk membaca data. */
import { currentSource } from "./current-source";
import type { DataSource } from "./source";

export const listHosts: DataSource["listHosts"] = (...args) => currentSource().listHosts(...args);
export const listAccounts: DataSource["listAccounts"] = (...args) => currentSource().listAccounts(...args);
export const listCashCategories: DataSource["listCashCategories"] = (...args) => currentSource().listCashCategories(...args);
export const getLatestMonth: DataSource["getLatestMonth"] = (...args) => currentSource().getLatestMonth(...args);
export const listSessionsByMonth: DataSource["listSessionsByMonth"] = (...args) => currentSource().listSessionsByMonth(...args);
export const listSessionsByDate: DataSource["listSessionsByDate"] = (...args) => currentSource().listSessionsByDate(...args);
export const getLastSessionByHost: DataSource["getLastSessionByHost"] = (...args) =>
  currentSource().getLastSessionByHost(...args);
export const listCashByMonth: DataSource["listCashByMonth"] = (...args) => currentSource().listCashByMonth(...args);
export const getRate: DataSource["getRate"] = (...args) => currentSource().getRate(...args);
export const getOpeningBalance: DataSource["getOpeningBalance"] = (...args) => currentSource().getOpeningBalance(...args);
export const listRates: DataSource["listRates"] = (...args) => currentSource().listRates(...args);
export const getFirstBalance: DataSource["getFirstBalance"] = (...args) => currentSource().getFirstBalance(...args);
export const listWallets: DataSource["listWallets"] = (...args) => currentSource().listWallets(...args);
export const listTransfersByMonth: DataSource["listTransfersByMonth"] = (...args) =>
  currentSource().listTransfersByMonth(...args);
export const getWalletBalances: DataSource["getWalletBalances"] = (...args) => currentSource().getWalletBalances(...args);
export const listDebts: DataSource["listDebts"] = (...args) => currentSource().listDebts(...args);
export const listPayouts: DataSource["listPayouts"] = (...args) => currentSource().listPayouts(...args);
export const listPayoutTotals: DataSource["listPayoutTotals"] = (...args) => currentSource().listPayoutTotals(...args);
export const getPayrollRules: DataSource["getPayrollRules"] = (...args) => currentSource().getPayrollRules(...args);
export const listPayslips: DataSource["listPayslips"] = (...args) => currentSource().listPayslips(...args);
export const listClosings: DataSource["listClosings"] = (...args) => currentSource().listClosings(...args);
export const isMonthClosed: DataSource["isMonthClosed"] = (...args) => currentSource().isMonthClosed(...args);
export const listStaff: DataSource["listStaff"] = (...args) => currentSource().listStaff(...args);
export const listStaffPayslips: DataSource["listStaffPayslips"] = (...args) => currentSource().listStaffPayslips(...args);
export const listInvestors: DataSource["listInvestors"] = (...args) => currentSource().listInvestors(...args);
export const getReceipt: DataSource["getReceipt"] = (...args) => currentSource().getReceipt(...args);
export const listAgents: DataSource["listAgents"] = (...args) => currentSource().listAgents(...args);
export const listCreators: DataSource["listCreators"] = (...args) => currentSource().listCreators(...args);
export const getBonusRules: DataSource["getBonusRules"] = (...args) => currentSource().getBonusRules(...args);
export const listBackstage: DataSource["listBackstage"] = (...args) => currentSource().listBackstage(...args);
export const listPartnerSlips: DataSource["listPartnerSlips"] = (...args) => currentSource().listPartnerSlips(...args);
export const listDevices: DataSource["listDevices"] = (...args) => currentSource().listDevices(...args);
export const listPins: DataSource["listPins"] = (...args) => currentSource().listPins(...args);
export const listScans: DataSource["listScans"] = (...args) => currentSource().listScans(...args);
export const listDayColors: DataSource["listDayColors"] = (...args) => currentSource().listDayColors(...args);
export const listSchedules: DataSource["listSchedules"] = (...args) => currentSource().listSchedules(...args);
export const listCorrections: DataSource["listCorrections"] = (...args) => currentSource().listCorrections(...args);
/** Satu-satunya yang tidak memakai Viewer, karena pengirimnya mesin. Yang diperiksa kunci dan Cloud ID. */
export const receiveScans: DataSource["receiveScans"] = (...args) => currentSource().receiveScans(...args);
export const listHostAccounts: DataSource["listHostAccounts"] = (...args) => currentSource().listHostAccounts(...args);
export const listOwnReports: DataSource["listOwnReports"] = (...args) => currentSource().listOwnReports(...args);
export const listPendingReports: DataSource["listPendingReports"] = (...args) => currentSource().listPendingReports(...args);
export const listReports: DataSource["listReports"] = (...args) => currentSource().listReports(...args);
export const getReport: DataSource["getReport"] = (...args) => currentSource().getReport(...args);
export const getReportPhoto: DataSource["getReportPhoto"] = (...args) => currentSource().getReportPhoto(...args);
export const listHostSchedule: DataSource["listHostSchedule"] = (...args) => currentSource().listHostSchedule(...args);
export const listStaffSchedule: DataSource["listStaffSchedule"] = (...args) => currentSource().listStaffSchedule(...args);
export const listLogins: DataSource["listLogins"] = (...args) => currentSource().listLogins(...args);
export const getCompany: DataSource["getCompany"] = (...args) => currentSource().getCompany(...args);
export const listChanges: DataSource["listChanges"] = (...args) => currentSource().listChanges(...args);
