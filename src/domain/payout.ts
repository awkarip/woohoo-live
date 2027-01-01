/** Perkiraan omzet live dibanding uang yang benar-benar cair dari TikTok. */
import { shiftMonth } from "./calendar";
import { cashValue, rateForMonth, revenueRupiah, type RatesByMonth } from "./finance";
import type { CashCategory, CashTransaction, LiveSession, PayoutKind, TiktokAccount } from "./types";

/** Jumlah satu bulan live. `month` adalah bulan live, bukan bulan uangnya masuk. */
export interface PayoutTotal {
  month: string;
  liveUsd: number;
  paidUsd: number;
  /** Uang yang diterima. */
  paidAmount: number;
  /** Sebelum potongan. Sama dengan paidAmount kalau potongannya tidak dicatat. */
  paidGross: number;
}

export interface PayoutRow extends PayoutTotal {
  /** null kalau kurs belum ada. */
  estimated: number | null;
  /** Yang ditarik sebelum potongan, dikurangi perkiraan. Minus berarti masih kurang. */
  difference: number | null;
}

/** Bulan-bulan berurutan yang berakhir di `last`, terbaru di atas. Bulan kosong tetap ditampilkan. */
export function buildPayoutRows(last: string, count: number, totals: PayoutTotal[], rates: RatesByMonth): PayoutRow[] {
  return Array.from({ length: count }, (_, i) => {
    const month = shiftMonth(last, -i);
    const total = totals.find((t) => t.month === month) ?? { month, liveUsd: 0, paidUsd: 0, paidAmount: 0, paidGross: 0 };
    const rate = rateForMonth(rates, month);
    const estimated = rate === null ? null : revenueRupiah(total.liveUsd, rate);
    return { ...total, estimated, difference: estimated === null ? null : total.paidGross - estimated };
  });
}

/** Angka sebelum ditarik. Tanpa catatan potongan, dianggap sama dengan yang diterima. */
export const grossValue = (t: CashTransaction) => t.payoutGross ?? cashValue(t);

/** Uang yang cair, dipisah menurut jenisnya. */
export const splitPayouts = (payouts: CashTransaction[]) => ({
  gifts: payouts.filter((t) => t.payoutKind === "gift"),
  sosbuzz: payouts.filter((t) => t.payoutKind === "sosbuzz"),
  commissions: payouts.filter((t) => t.payoutKind === "commission"),
});

export interface AccountPayout {
  /** null untuk pencairan yang belum dipilih akunnya, atau live yang akunnya kosong. */
  accountId: string | null;
  username: string;
  /** Banyaknya host yang memakai akun ini di bulan itu. */
  hosts: number;
  liveUsd: number;
  estimated: number | null;
  /** Yang ditarik dari akun, sebelum potongan. */
  withdrawn: number;
  /** Yang benar-benar diterima. */
  paid: number;
  difference: number | null;
}

/** Hasil live dibanding uang yang ditarik, per akun. Akun yang tidak dipakai dan tidak ditarik tidak ikut. */
export function buildAccountPayouts(
  sessions: LiveSession[],
  gifts: CashTransaction[],
  accounts: TiktokAccount[],
  rate: number | null,
): AccountPayout[] {
  const names = new Map<string | null, string>(accounts.map((a) => [a.id, a.username]));
  const results = sessions.flatMap((s) => s.accounts.filter((a) => a.accountId || a.usd > 0).map((a) => ({ ...a, hostId: s.hostId })));
  const ids = new Set([...results.map((r) => r.accountId), ...gifts.map((t) => t.payoutAccountId)]);
  return [...ids]
    .map((accountId): AccountPayout => {
      const own = results.filter((r) => r.accountId === accountId);
      const liveUsd = own.reduce((sum, r) => sum + r.usd, 0);
      const payouts = gifts.filter((t) => t.payoutAccountId === accountId);
      const withdrawn = payouts.reduce((sum, t) => sum + grossValue(t), 0);
      const estimated = rate === null ? null : revenueRupiah(liveUsd, rate);
      return {
        accountId,
        username: names.get(accountId) ?? "",
        hosts: new Set(own.map((r) => r.hostId)).size,
        liveUsd,
        estimated,
        withdrawn,
        paid: payouts.reduce((sum, t) => sum + cashValue(t), 0),
        difference: estimated === null ? null : withdrawn - estimated,
      };
    })
    .toSorted((a, b) => Number(a.accountId === null) - Number(b.accountId === null) || a.username.localeCompare(b.username, "id"));
}

/** Akun yang hasilnya belum ditarik semua, sisa terbesar di atas. */
export const pendingWithdrawals = (rows: AccountPayout[]): (AccountPayout & { remaining: number })[] =>
  rows
    .map((row) => ({ ...row, remaining: -(row.difference ?? 0) }))
    .filter((row) => row.accountId !== null && row.remaining > 0)
    .toSorted((a, b) => b.remaining - a.remaining);

export interface CommissionSplit {
  total: number;
  outside: number;
  own: number;
  /** Kenapa pembagiannya belum bisa dipercaya, atau null. */
  problem: "not-received" | "no-detail" | "too-large" | null;
}

/**
 * Komisi agensi cair sekaligus. Bagian host luar diambil dari rinciannya, sisanya milik akun agensi.
 * Jumlah keduanya selalu sama dengan uang yang cair. `outsideDetails` berisi rincian per host luar.
 */
export function splitCommission(total: number, outsideDetails: number[]): CommissionSplit {
  const detail = outsideDetails.reduce((sum, amount) => sum + amount, 0);
  const outside = Math.min(detail, total);
  const problem = detail > total ? (total === 0 ? "not-received" : "too-large") : total > 0 && detail === 0 && outsideDetails.length > 0 ? "no-detail" : null;
  return { total, outside, own: total - outside, problem };
}

export interface IncomeSource {
  /** null untuk uang masuk yang bukan dari TikTok. */
  kind: PayoutKind | null;
  accountId: string | null;
  count: number;
  gross: number;
  received: number;
}

/** Uang masuk dijumlahkan per jenis dan akun, yang terbesar di atas. Jumlah `received` sama dengan total uang masuk. */
export function groupIncome(cash: CashTransaction[]): IncomeSource[] {
  const groups = Map.groupBy(cash.filter((t) => t.type === "income"), (t) => `${t.payoutKind ?? ""}|${t.payoutAccountId ?? ""}`);
  return [...groups.values()]
    .map((list): IncomeSource => ({
      kind: list[0]?.payoutKind ?? null,
      accountId: list[0]?.payoutAccountId ?? null,
      count: list.length,
      gross: list.reduce((sum, t) => sum + grossValue(t), 0),
      received: list.reduce((sum, t) => sum + cashValue(t), 0),
    }))
    .toSorted((a, b) => b.received - a.received);
}

export interface SaweriaStatus {
  /** Saweria host di isian gajinya, sebelum dibagi. */
  recorded: number;
  /** Yang sudah dicatat masuk kas untuk bulan live itu. */
  received: number;
  remaining: number;
}

/** Saweria diisi di gaji host dan uangnya dicatat terpisah di kas, jadi bisa saja baru salah satunya yang tercatat. */
export function saweriaStatus(recordedPerHost: number[], sosbuzz: CashTransaction[]): SaweriaStatus {
  const recorded = recordedPerHost.reduce((sum, amount) => sum + amount, 0);
  const received = sosbuzz.reduce((sum, t) => sum + grossValue(t), 0);
  return { recorded, received, remaining: Math.max(0, recorded - received) };
}

/** Nama kategori yang lazim untuk tiap jenis. */
const USUAL_NAMES: Record<PayoutKind, RegExp> = { gift: /koin|gift/i, sosbuzz: /sosbuzz|saweria/i, commission: /agency|agensi|komisi/i };

/** Kategori yang terakhir dipakai untuk tiap jenis, atau yang namanya cocok kalau belum pernah. Kosong kalau tidak ketemu. */
export function payoutCategories(cash: CashTransaction[], categories: CashCategory[]): Record<PayoutKind, string> {
  const income = categories.filter((c) => c.type === "income" && c.inProfitLoss);
  const ids = new Set(income.map((c) => c.id));
  const found: Record<PayoutKind, string> = { gift: "", sosbuzz: "", commission: "" };
  for (const t of cash.toSorted((a, b) => a.date.localeCompare(b.date))) if (t.payoutKind && ids.has(t.categoryId)) found[t.payoutKind] = t.categoryId;
  const only = income.length === 1 ? (income[0]?.id ?? "") : "";
  const guess = (kind: PayoutKind) => found[kind] || (income.find((c) => USUAL_NAMES[kind].test(c.name))?.id ?? only);
  return { gift: guess("gift"), sosbuzz: guess("sosbuzz"), commission: guess("commission") };
}
