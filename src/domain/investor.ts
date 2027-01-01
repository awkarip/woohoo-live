/** Modal investor. Bagi hasilnya belum ditentukan, jadi hanya uang masuk dan pengembaliannya yang dicatat. */
import { sumCash } from "./finance";
import type { Checked } from "./finance-input";
import type { ActiveStatus, CashCategory, CashTransaction, CashType } from "./types";

export interface Investor {
  id: string;
  code: string;
  name: string;
  note: string;
  status: Exclude<ActiveStatus, "PERLU KONFIRMASI">;
  /** Semua kas yang menunjuk investor ini. */
  movements: CashTransaction[];
}
export type InvestorInput = Pick<Investor, "name" | "note" | "status">;

export function investorCapital({ movements }: Pick<Investor, "movements">) {
  const paidIn = sumCash(movements, "income");
  const returned = sumCash(movements, "expense");
  return { paidIn, returned, remaining: paidIn - returned };
}

/** Modal bukan hasil usaha, dan tidak boleh terlihat manager. */
export const investorCategories = (categories: CashCategory[], type: CashType): CashCategory[] =>
  categories.filter((c) => c.type === type && c.isSensitive && !c.inProfitLoss);

/** Aturannya sama dengan check_investor di database. */
export const investorProblem = (movements: CashTransaction[]): string | null =>
  investorCapital({ movements }).remaining < 0 ? "Pengembalian melebihi sisa modal investor." : null;

export function parseInvestor(form: Record<keyof InvestorInput, string>): Checked<InvestorInput> {
  const name = form.name.trim().replace(/\s+/g, " ");
  const note = form.note.trim();
  if (!name) return { ok: false, error: "Isi nama investor." };
  if (name.length > 60) return { ok: false, error: "Nama paling panjang 60 huruf." };
  if (note.length > 300) return { ok: false, error: "Catatan paling panjang 300 huruf." };
  return { ok: true, value: { name, note, status: form.status === "NONAKTIF" ? "NONAKTIF" : "AKTIF" } };
}
