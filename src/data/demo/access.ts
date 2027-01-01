/** Akun login di mode contoh. Tidak benar-benar bisa dipakai masuk. */
import { canSeeFinance } from "@/domain/finance";
import type { AccessSource } from "../access-source";
import type { SaveResult } from "../source";
import { agencyOf, isReadOnly, NOT_FOUND, READ_ONLY } from "./store";

const STAFF_TAKEN: SaveResult = { ok: false, error: "Karyawan ini sudah disambungkan ke akun lain." };

export const demoAccess: AccessSource = {
  async listLogins(viewer) {
    return canSeeFinance(viewer.role) ? agencyOf(viewer).logins : [];
  },
  async createLogin(viewer, { person }) {
    if (isReadOnly()) return READ_ONLY;
    const { id, hosts, logins, staff } = agencyOf(viewer);
    const next = { id: `${id}-login${logins.length + 1}`, status: "AKTIF" as const };
    if (person.role !== "host") {
      if (person.staffId && !staff.some((s) => s.id === person.staffId)) return NOT_FOUND;
      if (person.staffId && logins.some((l) => l.staffId === person.staffId)) return STAFF_TAKEN;
      logins.push({ ...next, ...person, hostId: null });
      return { ok: true };
    }
    const host = hosts.find((h) => h.id === person.hostId);
    if (!host) return NOT_FOUND;
    if (logins.some((l) => l.hostId === host.id)) return { ok: false, error: `${host.name} sudah punya akun.` };
    logins.push({ ...next, ...person, name: host.name, staffId: null });
    return { ok: true };
  },
  async saveMember(viewer, id, input) {
    if (isReadOnly()) return READ_ONLY;
    const { logins, staff } = agencyOf(viewer);
    const login = logins.find((l) => l.id === id && l.role !== "host");
    if (!login || id === viewer.userId || (input.staffId && !staff.some((s) => s.id === input.staffId))) return NOT_FOUND;
    if (input.staffId && logins.some((l) => l.id !== id && l.staffId === input.staffId)) return STAFF_TAKEN;
    Object.assign(login, input);
    return { ok: true };
  },
  async saveHostLogin(viewer, id, status) {
    if (isReadOnly()) return READ_ONLY;
    const login = agencyOf(viewer).logins.find((l) => l.id === id && l.role === "host");
    if (!login) return NOT_FOUND;
    login.status = status;
    return { ok: true };
  },
};
