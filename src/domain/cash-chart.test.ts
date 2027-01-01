import { expect, it } from "vitest";
import { CASH_SORTS, runningTotals, sortCash, topShares } from "./cash-chart";
import { cash } from "./test-helpers";

it("mengurutkan transaksi, dan yang nilainya sama tetap terbaru dulu", () => {
  const list = [
    cash({ code: "K0009", date: "2026-12-01", amount: 50, description: "Listrik" }),
    cash({ code: "K0010", date: "2026-12-01", amount: 20, qty: 5, description: "air" }),
    cash({ code: "K0002", date: "2026-12-03", amount: 50, description: "Zoom" }),
  ];
  const codes = Object.fromEntries(CASH_SORTS.map((sort) => [sort, sortCash(list, sort).map((t) => t.code)]));
  expect(codes).toEqual({
    newest: ["K0002", "K0010", "K0009"],
    oldest: ["K0009", "K0010", "K0002"],
    largest: ["K0010", "K0002", "K0009"],
    smallest: ["K0002", "K0009", "K0010"],
    name: ["K0010", "K0009", "K0002"],
  });
});

it("menjumlahkan berjalan", () => {
  expect(runningTotals([10, 0, 5])).toEqual([10, 10, 15]);
});

it("porsi menggabung sisanya, termasuk yang sudah digabung sebelumnya", () => {
  const row = (key: string, current: number) => ({ key, name: key, current, previous: 0 });
  const shares = topShares([row("a", 50), row("b", 30), row("c", 5), row("", 15)], 2);
  expect(shares).toEqual([{ key: "a", name: "a", amount: 50 }, { key: "b", name: "b", amount: 30 }, { key: "", name: "Lainnya", amount: 20 }]);
  expect(topShares([row("a", 50), row("b", 0)], 2)).toEqual([{ key: "a", name: "a", amount: 50 }]);
});
