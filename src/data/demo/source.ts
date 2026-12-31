/** Data palsu untuk mode contoh. Hak aksesnya meniru RLS di database. */
import { monthOf, todayInJakarta } from "@/domain/calendar";
import { canSeeFinance, openingBalanceFor, rateForMonth } from "@/domain/finance";
import type { CashCategory } from "@/domain/types";
import type { DataSource, LastSession, SaveResult } from "../source";
import type { Viewer } from "../viewer";
import { demoAgencies, type DemoAgency } from "./seed";

function agencyOf(viewer: Viewer): DemoAgency {
  const agency = demoAgencies(todayInJakarta()).find((a) => a.id === viewer.agencyId);
  if (!agency) throw new Error("Agensi tidak ditemukan.");
  return agency;
}

const visibleCategories = (viewer: Viewer): CashCategory[] =>
  agencyOf(viewer).categories.filter((c) => canSeeFinance(viewer.role) || !c.isSensitive);

const NOT_FOUND: SaveResult = { ok: false, error: "Data tidak ditemukan. Muat ulang halaman." };
const READ_ONLY: SaveResult = { ok: false, error: "Mode contoh ini hanya untuk dilihat, jadi tidak bisa menyimpan." };

/** Demo yang dibuka banyak orang tidak boleh saling mengubah isinya. */
const isReadOnly = () => process.env.NODE_ENV === "production";

/** Menambah atau mengubah satu data di memori. Kodenya melanjutkan nomor terakhir. */
function saveIn<T extends { id: string; code: string }>(
  list: T[],
  id: string | null,
  values: Omit<T, "id" | "code">,
  prefix: string,
  idPrefix: string,
): SaveResult {
  if (isReadOnly()) return READ_ONLY;
  if (id) {
    const current = list.find((item) => item.id === id);
    if (!current) return NOT_FOUND;
    Object.assign(current, values);
    return { ok: true };
  }
  const number = list.length + 1;
  const code = prefix + String(number).padStart(2, "0");
  list.push({ ...values, id: `${idPrefix}${number}`, code } as T);
  return { ok: true };
}

export const demoSource: DataSource = {
  async listHosts(viewer) {
    return agencyOf(viewer).hosts;
  },
  async saveHost(viewer, { id, ...values }) {
    const agency = agencyOf(viewer);
    return saveIn(agency.hosts, id, values, "H", `${agency.id}-h`);
  },
  async listAccounts(viewer) {
    return agencyOf(viewer).accounts;
  },
  async saveAccount(viewer, { id, ...values }) {
    const agency = agencyOf(viewer);
    return saveIn(agency.accounts, id, values, "AK", `${agency.id}-a`);
  },
  async listCashCategories(viewer) {
    return visibleCategories(viewer);
  },
  async getLatestMonth(viewer) {
    const latest = agencyOf(viewer).sessions.reduce((max, s) => (s.date > max ? s.date : max), "");
    return monthOf(latest || todayInJakarta());
  },
  async listSessionsByMonth(viewer, month) {
    return agencyOf(viewer).sessions.filter((s) => monthOf(s.date) === month);
  },
  async listSessionsByDate(viewer, date) {
    return agencyOf(viewer).sessions.filter((s) => s.date === date);
  },
  async saveSessions(viewer, date, sessions) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const taken = sessions.find((s) => agency.sessions.some((old) => old.date === date && old.hostId === s.hostId));
    if (taken) {
      const name = agency.hosts.find((h) => h.id === taken.hostId)?.name;
      return { ok: false, error: `${name} sudah tercatat di tanggal ini. Ubah data yang lama.` };
    }
    for (const session of sessions) {
      const number = agency.sessions.length + 1;
      const code = `S${String(number).padStart(4, "0")}`;
      agency.sessions.push({ ...session, id: `${agency.id}-s${number}`, code, date });
    }
    return { ok: true };
  },
  async updateSession(viewer, id, session) {
    if (isReadOnly()) return READ_ONLY;
    const current = agencyOf(viewer).sessions.find((s) => s.id === id);
    if (!current) return NOT_FOUND;
    Object.assign(current, session);
    return { ok: true };
  },
  async getLastSessionByHost(viewer, date) {
    const last = new Map<string, LastSession>();
    for (const session of agencyOf(viewer).sessions.toSorted((a, b) => a.date.localeCompare(b.date))) {
      const accountId = session.accounts[0]?.accountId;
      if (session.date < date && accountId) last.set(session.hostId, { accountId, scheduleMin: session.scheduleMin });
    }
    return last;
  },
  async listCashByMonth(viewer, month) {
    const allowed = new Set(visibleCategories(viewer).map((c) => c.id));
    return agencyOf(viewer).cash.filter((t) => monthOf(t.date) === month && allowed.has(t.categoryId));
  },
  async saveCash(viewer, id, input) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const category = visibleCategories(viewer).find((c) => c.id === input.categoryId);
    if (!category) return { ok: false, error: "Pilih kategori dari daftar." };
    if (!id) {
      const number = agency.cash.length + 1;
      const code = `K${String(number).padStart(4, "0")}`;
      agency.cash.push({ ...input, id: `${agency.id}-k${number}`, code, type: category.type });
      return { ok: true };
    }
    const current = agency.cash.find((t) => t.id === id);
    if (!current || !visibleCategories(viewer).some((c) => c.id === current.categoryId)) return NOT_FOUND;
    // Tipe hanya ikut berubah kalau kategorinya diganti, sama seperti di database.
    const type = current.categoryId === input.categoryId ? current.type : category.type;
    Object.assign(current, input, { type });
    return { ok: true };
  },
  async listRates(viewer) {
    const rates = Object.entries(agencyOf(viewer).rates).map(([month, rate]) => ({ month, rate }));
    return rates.sort((a, b) => b.month.localeCompare(a.month));
  },
  async saveRate(viewer, { month, rate }) {
    if (isReadOnly()) return READ_ONLY;
    agencyOf(viewer).rates[month] = rate;
    return { ok: true };
  },
  async getFirstBalance(viewer) {
    return canSeeFinance(viewer.role) ? agencyOf(viewer).opening : null;
  },
  async saveFirstBalance(viewer, input) {
    if (isReadOnly()) return READ_ONLY;
    agencyOf(viewer).opening = input;
    return { ok: true };
  },
  async getRate(viewer, month) {
    return rateForMonth(agencyOf(viewer).rates, month);
  },
  async getOpeningBalance(viewer, month) {
    if (!canSeeFinance(viewer.role)) return null;
    const agency = agencyOf(viewer);
    return openingBalanceFor(month, agency.opening, agency.cash);
  },
};
