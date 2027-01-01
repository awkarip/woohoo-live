import { expect, it } from "vitest";
import type { ImportData } from "../import/convert";
import { buildLocalData } from "./build";

const data: ImportData = {
  hosts: [{ code: "H01", name: "ALYA", type: "KONTRAK", status: "AKTIF", note: "" }],
  accounts: [],
  categories: [
    { name: "Biaya Listrik", type: "expense", group_name: "BIAYA TETAP", is_sensitive: false },
    { name: "Kasbon Host", type: "expense", group_name: "LAIN", is_sensitive: true },
  ],
  sessions: [],
  cash: [{ code: "K0001", transaction_date: "2026-10-02", description: "contoh", category_name: "Kasbon Host", type: "expense", qty: 2, amount: 500, note: "", needs_review: false, source_row: 1 }],
  rates: [{ month: "2026-10-01", usd_rate: 16500 }],
  opening: { month: "2026-10-01", amount: 1000 },
};

it("kategori tersambung, dan kasbon bukan biaya", () => {
  const local = buildLocalData(data, { payslips: [{ host: "ALYA", advance: 100 }, { host: "TIDAK ADA" }] });
  expect(local.categories.map((c) => c.inProfitLoss)).toEqual([true, false]);
  expect(local.cash[0]).toMatchObject({ categoryId: local.categories[1]?.id, qty: 2, amount: 500, walletId: local.wallets[0]?.id });
  expect(local.rates).toEqual({ "2026-10": 16500 });
  expect(local.opening).toEqual({ month: "2026-10", amount: 1000 });
  expect(local.payslips.map((p) => [p.hostId, p.month, p.input.advance])).toEqual([["H01", "2026-10", 100]]);
});
