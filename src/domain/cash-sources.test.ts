import { expect, it } from "vitest";
import { incomeSourceNames, rankIncome } from "./cash-insight";
import { cash } from "./test-helpers";

it("memisahkan uang masuk menurut asalnya, walau kategorinya sama", () => {
  const income = { type: "income", categoryId: "koin" } as const;
  const names = incomeSourceNames(
    [{ id: "koin", name: "Cash masuk", type: "income", groupName: "", isSensitive: false, inProfitLoss: true }],
    { gift: "Koin", sosbuzz: "Sosbuzz", commission: "Agency" },
  );
  const now = [
    cash({ ...income, payoutKind: "gift", payoutMonth: "2026-12", amount: 70 }),
    cash({ ...income, payoutKind: "commission", payoutMonth: "2026-12", amount: 90 }),
    cash({ ...income, amount: 5 }),
    cash({ type: "expense", categoryId: "koin", amount: 999 }),
  ];
  expect(rankIncome(now, [cash({ ...income, payoutKind: "gift", payoutMonth: "2026-11", amount: 40 })], names).map((r) => [r.key, r.name, r.current, r.previous])).toEqual([
    ["commission", "Agency", 90, 0],
    ["gift", "Koin", 70, 40],
    ["koin", "Cash masuk", 5, 0],
  ]);
});
