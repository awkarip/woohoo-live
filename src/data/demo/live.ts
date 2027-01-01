/** Host, akun TikTok, dan live harian, di mode contoh. */
import { monthOf, todayInJakarta } from "@/domain/calendar";
import type { LiveSource, LastSession, SaveResult } from "../source";
import { agencyOf, isReadOnly, lockedMonth, NOT_FOUND, READ_ONLY } from "./store";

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

export const demoLive: LiveSource = {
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
    if (values.status !== "NONAKTIF" && agency.creators.some((c) => c.username === values.username && c.status === "AKTIF")) {
      return { ok: false, error: `@${values.username} masih terdaftar sebagai akun host luar.` };
    }
    return saveIn(agency.accounts, id, values, "AK", `${agency.id}-a`);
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
    const locked = lockedMonth(agency, date);
    if (locked) return locked;
    const taken = sessions.find((s) => agency.sessions.some((old) => old.date === date && old.hostId === s.hostId));
    if (taken) {
      const name = agency.hosts.find((h) => h.id === taken.hostId)?.name;
      return { ok: false, error: `${name} sudah tercatat di tanggal ini. Ubah data yang lama.` };
    }
    for (const session of sessions) {
      const number = agency.sessions.length + 1;
      const code = `S${String(number).padStart(4, "0")}`;
      agency.sessions.push({ ...session, id: `${agency.id}-s${number}`, code, date, review: null });
    }
    return { ok: true };
  },

  async updateSession(viewer, id, session) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const current = agency.sessions.find((s) => s.id === id);
    if (!current) return NOT_FOUND;
    const locked = lockedMonth(agency, current.date);
    if (locked) return locked;
    Object.assign(current, session, { review: null });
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
};
