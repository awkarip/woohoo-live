/**
 * Data asli untuk dicoba di komputer sendiri, menggantikan agensi contoh pertama. Supabase tidak disentuh.
 * Filenya dibuat `npm run data:local`, disimpan di luar repo, dan ditunjuk LOCAL_DATA_FILE di .env.development.local.
 */
import { readFileSync } from "node:fs";
import { EMPTY_COMPANY } from "@/domain/company";
import { teamLogins } from "./logins-seed";
import type { DemoAgency } from "./seed";

export type LocalData = Pick<DemoAgency, "hosts" | "accounts" | "categories" | "sessions" | "cash" | "wallets" | "rates" | "opening" | "payrollRules" | "payslips"> & Partial<Pick<DemoAgency, "staff">>;

/** Hanya saat pengembangan, supaya data asli tidak pernah ikut ke server yang dibuka orang. */
export const localDataFile = (): string | null => (process.env.NODE_ENV === "development" && process.env.LOCAL_DATA_FILE) || null;

export function localAgency(path: string, id: string, name: string): DemoAgency {
  const data = JSON.parse(readFileSync(path, "utf8")) as LocalData;
  return {
    id,
    name,
    ...data,
    transfers: [],
    debts: [],
    closings: [],
    staff: data.staff ?? [],
    staffPayslips: [],
    investors: [],
    agents: [],
    creators: [],
    bonusRules: null,
    partnerSlips: [],
    backstage: new Map(),
    receipts: new Map(),
    attendance: { devices: [], pins: [], scans: [], corrections: [], schedules: [], dayColors: [] },
    logins: teamLogins(data.staff),
    company: EMPTY_COMPANY,
    changes: [],
    reports: { items: [], photos: new Map() },
  };
}
