/** Menarik uang dari banyak akun TikTok sekaligus. Rekeningnya boleh berbeda, dan satu akun boleh dipecah. */
import { EMPTY_PAYOUT, parseCash, type CashInput, type Checked } from "./finance-input";
import type { CashTransaction, TiktokAccount } from "./types";

export const MAX_WITHDRAWALS = 200;

/** Semua isian masih berupa teks. */
export interface WithdrawalRow {
  accountId: string;
  walletId: string;
  gross: string;
  received: string;
}

export interface WithdrawalForm {
  kind: string;
  month: string;
  date: string;
  categoryId: string;
  rows: WithdrawalRow[];
}

/** Baris tanpa angka dilewati. Satu baris salah membatalkan semuanya, dan pesannya menyebut akunnya. */
export function parseWithdrawals(form: WithdrawalForm, accounts: TiktokAccount[], description: string): Checked<CashInput[]> {
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  const filled = form.rows.filter((row) => row.received.trim() || row.gross.trim());
  if (form.kind !== "gift" && form.kind !== "sosbuzz") return { ok: false, error: "Pilih jenis uang masuk." };
  if (filled.length === 0) return { ok: false, error: "Isi uang yang diterima, minimal satu akun." };
  if (filled.length > MAX_WITHDRAWALS) return { ok: false, error: `Paling banyak ${MAX_WITHDRAWALS} baris sekali simpan.` };
  const inputs: CashInput[] = [];
  for (const row of filled) {
    const username = usernames.get(row.accountId);
    if (!username) return { ok: false, error: "Ada akun yang tidak dikenal. Muat ulang halaman." };
    if (!row.received.trim()) return { ok: false, error: `@${username}: isi uang yang diterima.` };
    const cash = parseCash({
      ...EMPTY_PAYOUT,
      date: form.date,
      categoryId: form.categoryId,
      walletId: row.walletId,
      description: `${description} @${username}`,
      qty: "1",
      amount: row.received,
      payee: "",
      reference: "",
      note: "",
      payoutKind: form.kind,
      payoutMonth: form.month,
      payoutGross: row.gross,
      payoutAccountId: row.accountId,
    });
    if (!cash.ok) return { ok: false, error: `@${username}: ${cash.error}` };
    inputs.push(cash.value);
  }
  return { ok: true, value: inputs };
}

/** Rekening yang terakhir dipakai tiap akun. Kuncinya ID akun. */
export function lastWallets(cash: CashTransaction[]): Record<string, string> {
  const found: Record<string, string> = {};
  const oldestFirst = cash.toSorted((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code, "id", { numeric: true }));
  for (const t of oldestFirst) if (t.payoutAccountId) found[t.payoutAccountId] = t.walletId;
  return found;
}
