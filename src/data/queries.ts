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
