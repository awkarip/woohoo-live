import { expect, it } from "vitest";
import { searchCash } from "./cash-search";
import { cash } from "./test-helpers";

it("mencari di tulisan, isi nota, nama tambahan, dan nominal", () => {
  const list = [
    cash({ id: "a", code: "K0001", description: "Konsumsi kantor", payee: "Warung A", amount: 1_500_000 }),
    cash({ id: "b", code: "K0002", description: "ATK", amount: 70, items: [{ name: "Kertas A4", qty: 1, price: 70 }] }),
  ];
  const find = (query: string) => searchCash(list, query, (t) => [t.id === "a" ? "Biaya Konsumsi" : undefined]).map((t) => t.id);
  expect([find(" "), find("WARUNG kantor"), find("kertas"), find("biaya"), find("1.500.000"), find("1500"), find("k0002"), find("warung atk")]).toEqual([["a", "b"], ["a"], ["b"], ["a"], ["a"], ["a"], ["b"], []]);
});
