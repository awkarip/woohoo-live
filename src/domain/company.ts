/** Profil agensi dan pilihan jam masuk yang diisi owner di Pengaturan. */
import type { Checked } from "./finance-input";
import { parseClock } from "./parse-input";
import { fail } from "./parse-result";

/** Jam masuk yang sering dipakai, supaya jadwal tinggal diklik. */
export interface Shift {
  name: string;
  startMin: number;
}

export interface Company {
  address: string;
  /** Nama di "Disetujui oleh" pada slip. Kosong berarti memakai nama agensi. */
  approver: string;
  shifts: Shift[];
}

export const EMPTY_COMPANY: Company = { address: "", approver: "", shifts: [] };

export interface CompanyInput {
  name: string;
  address: string;
  approver: string;
}

export const MAX_SHIFTS = 8;
const clean = (text: string) => text.trim().replace(/\s+/g, " ");

export function parseCompany(form: CompanyInput): Checked<CompanyInput> {
  const value = { name: clean(form.name), address: clean(form.address), approver: clean(form.approver) };
  if (!value.name) return fail("Isi nama perusahaannya.");
  if (value.name.length > 80) return fail("Nama perusahaan paling panjang 80 huruf.");
  if (value.address.length > 300) return fail("Alamat paling panjang 300 huruf.");
  if (value.approver.length > 60) return fail("Nama penyetuju paling panjang 60 huruf.");
  return { ok: true, value };
}

/** Baris yang kosong dilewati. Hasilnya urut dari jam paling pagi. */
export function parseShifts(rows: { name: string; start: string }[]): Checked<Shift[]> {
  const shifts: Shift[] = [];
  for (const row of rows) {
    const name = clean(row.name);
    if (!name && !row.start.trim()) continue;
    if (!name) return fail(`Jam ${row.start.trim()}: isi nama shiftnya.`);
    if (name.length > 20) return fail(`${name}: nama paling panjang 20 huruf.`);
    const start = parseClock(row.start);
    if (!start.ok || start.value === null) return fail(`${name}: isi jam masuknya, contoh 9 atau 18:30.`);
    if (shifts.some((s) => s.name.toLowerCase() === name.toLowerCase())) return fail(`${name} ditulis dua kali.`);
    shifts.push({ name, startMin: start.value });
  }
  if (shifts.length > MAX_SHIFTS) return fail(`Paling banyak ${MAX_SHIFTS} shift.`);
  return { ok: true, value: shifts.toSorted((a, b) => a.startMin - b.startMin) };
}
