/** Profil agensi dan riwayat perubahan di mode contoh. */
import { canSeeFinance } from "@/domain/finance";
import type { SettingsSource } from "../settings-source";
import { agencyOf, isReadOnly, NOT_FOUND, READ_ONLY } from "./store";

export const demoSettings: SettingsSource = {
  async getCompany(viewer) {
    return agencyOf(viewer).company;
  },
  async saveCompany(viewer, { name, address, approver }) {
    if (isReadOnly()) return READ_ONLY;
    if (!canSeeFinance(viewer.role)) return NOT_FOUND;
    const agency = agencyOf(viewer);
    agency.name = name;
    agency.company = { ...agency.company, address, approver };
    return { ok: true };
  },
  async saveShifts(viewer, shifts) {
    if (isReadOnly()) return READ_ONLY;
    if (!canSeeFinance(viewer.role)) return NOT_FOUND;
    const agency = agencyOf(viewer);
    agency.company = { ...agency.company, shifts };
    return { ok: true };
  },
  async listChanges(viewer, { tables, before, limit }) {
    if (!canSeeFinance(viewer.role)) return [];
    return agencyOf(viewer)
      .changes.filter((c) => (tables.length === 0 || tables.includes(c.table)) && (before === null || c.id < before))
      .toReversed()
      .slice(0, limit);
  },
};
