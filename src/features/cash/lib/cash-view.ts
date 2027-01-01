import { CASH_ISSUES, checkCash, type CashIssue } from "@/domain/cash-check";
import { CASH_SORTS } from "@/domain/cash-chart";
import { incomeSource, incomeSourceNames, rankCash, rankIncome, type RankedCash } from "@/domain/cash-insight";
import { searchCash } from "@/domain/cash-search";
import { EXPENSE_GROUPS, expenseGroup, type ExpenseGroup } from "@/domain/expense";
import type { CashCategory, CashTransaction, TiktokAccount } from "@/domain/types";
import { PAYOUT_LABELS } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readOption, type RawParams } from "@/lib/search-params";

const RANK_LIMIT = 8;

/** Yang pertama adalah pilihan awal. */
export const CASH_CHARTS = ["daily", "running", "share", "months"] as const;
export type CashChartKind = (typeof CASH_CHARTS)[number];
export const PROOFS = ["any", "missing", "attached"] as const;
export type CashView = "all" | "income" | "expense";

export const GROUP_LABELS: Record<ExpenseGroup, string> = { office: "Kantor", salary: "Gaji", outside: "Di luar biaya" };
const PATHS: Record<CashView, string> = { all: ROUTES.cash, income: ROUTES.cashIncome, expense: ROUTES.cashExpense };

interface ViewInput {
  params: RawParams;
  month: string;
  type: CashView;
  cash: CashTransaction[];
  /** Masa pembanding di bulan lalu. */
  previous: CashTransaction[];
  categories: CashCategory[];
  accounts: TiktokAccount[];
}

export type CashViewData = ReturnType<typeof buildCashView>;

/** Menyaring kas menurut pilihan di alamat. Uang masuk dipilih menurut asalnya, uang keluar menurut kategorinya. */
export function buildCashView({ params, month, type, cash, previous, categories, accounts }: ViewInput) {
  const isIncome = type === "income";
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  const names = isIncome ? incomeSourceNames(categories, PAYOUT_LABELS) : categoryNames;
  const key = isIncome ? "source" : "category";
  const keyOf = isIncome ? incomeSource : (t: CashTransaction) => t.categoryId;

  const groupOf = new Map(categories.map((c) => [c.id, expenseGroup(c)]));
  const group = type === "expense" ? readOption(params, "group", ["", ...EXPENSE_GROUPS], "") : "";
  const inGroup = (t: CashTransaction) => (type === "all" || t.type === type) && (!group || groupOf.get(t.categoryId) === group);

  const read = (name: string) => (typeof params[name] === "string" ? params[name] : "");
  const picked = names.has(read(key)) ? read(key) : "";
  const account = isIncome && picked ? accounts.find((a) => a.id === params.account) : undefined;
  const query = read("q").trim().slice(0, 80);
  const proof = readOption(params, "proof", PROOFS, "any");
  const check = readOption(params, "check", ["", ...CASH_ISSUES], "");
  const sort = readOption(params, "sort", CASH_SORTS, "newest");
  const chart = readOption(params, "chart", CASH_CHARTS, "daily");

  const ofType = cash.filter(inGroup);
  const issues = checkCash(ofType, categories);
  const matches = (t: CashTransaction) => inGroup(t) && (!picked || keyOf(t) === picked) && (!account || t.payoutAccountId === account.id);
  const shown = ofType.filter(matches);
  const listed = searchCash(shown, query, (t) => [categoryNames.get(t.categoryId), usernames.get(t.payoutAccountId ?? "")]).filter(
    (t) => (proof === "any" || t.hasReceipt === (proof === "attached")) && (!check || issues.get(t.id)?.includes(check)),
  );

  const drop = (values: Record<string, string>) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ""));
  const path = PATHS[type];
  const view = { month, sort: sort === "newest" ? "" : sort, chart: chart === "daily" ? "" : chart, group };
  const list = { q: query, proof: proof === "any" ? "" : proof, check };
  const filter = { [key]: picked, account: account?.id ?? "" };
  const href = (changes: Record<string, string>, to = path) => hrefWith(to, drop({ ...view, ...list, ...changes }));

  const previousInGroup = previous.filter(inGroup);
  const ranked: RankedCash[] = isIncome ? rankIncome(ofType, previousInGroup, names) : rankCash(ofType, previousInGroup, categories, "expense", RANK_LIMIT);
  // Yang sedang dipilih tetap ada di daftar, walau bulan ini belum ada uangnya.
  const keys = new Set([...ofType.map(keyOf), ...(picked ? [picked] : [])]);
  const options = [...keys].map((value) => ({ value, label: names.get(value) ?? "Tidak dikenal" })).toSorted((a, b) => a.label.localeCompare(b.label, "id"));

  return {
    /** Daftar pilihan saringan di atas transaksi. */
    filter: { param: key, value: picked, options: [{ value: "", label: isIncome ? "Semua sumber" : "Semua kategori" }, ...options] },
    group,
    query,
    proof,
    check,
    /** Pilihan "Perlu dicek": hanya yang ada masalahnya, dan yang sedang dipilih. */
    checks: CASH_ISSUES.filter((issue): issue is CashIssue => issue === check || ofType.some((t) => issues.get(t.id)?.includes(issue))),
    sort,
    chart,
    account,
    /** Semua di halaman ini, sebelum disaring menurut asal atau kategori. */
    ofType,
    previousInGroup,
    /** Yang dihitung di grafik. */
    shown,
    /** Yang muncul di daftar, setelah dicari. */
    listed,
    isSearching: query !== "" || proof !== "any" || check !== "",
    matches,
    /** Isi uangnya menurut asal atau kategori. */
    breakdown: (transactions: CashTransaction[]): RankedCash[] => (isIncome ? rankIncome(transactions, [], names) : rankCash(transactions, [], categories, "expense", RANK_LIMIT)),
    /** Tulisan untuk pilihan yang sedang aktif. Kosong kalau tidak ada. */
    label: [names.get(picked) ?? (group && GROUP_LABELS[group]), account && `@${account.username}`].filter(Boolean).join(" "),
    clearHref: href({}),
    pageHref: (page: number) => href({ ...filter, page: String(page) }),
    chartHref: (kind: CashChartKind) => href({ ...filter, chart: kind === "daily" ? "" : kind }),
    accountHref: (kind: string, accountId: string) => href({ source: kind, account: accountId }),
    groupHref: (next: ExpenseGroup | "") => href({ group: next }),
    searchHref: (text: string) => href({ ...filter, q: text }),
    ranking: ranked.map((row) => ({
      ...row,
      isActive: row.key !== "" && row.key === picked,
      // Diklik lagi untuk melepas pilihan.
      href: row.key ? (row.key === picked && !account ? href({}) : href({ [key]: row.key }, isIncome ? ROUTES.cashIncome : ROUTES.cashExpense)) : undefined,
    })),
  };
}
