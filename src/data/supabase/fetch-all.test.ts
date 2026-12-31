import { expect, it } from "vitest";
import { fetchAll } from "./fetch-all";

const table = (total: number, serverLimit: number) => (from: number, to: number) => {
  const size = Math.max(0, Math.min(to - from + 1, serverLimit, total - from));
  return Promise.resolve({ data: Array.from({ length: size }, (_, i) => from + i), count: total, error: null });
};

it("mengambil semua baris walau server membatasi lebih kecil dari yang diminta", async () => {
  const rows = await fetchAll("sesi", table(1234, 100));
  expect(rows).toHaveLength(1234);
  expect(new Set(rows).size).toBe(1234);
});

it("tabel kosong menghasilkan daftar kosong", async () => {
  expect(await fetchAll("sesi", table(0, 1000))).toEqual([]);
});

it("melaporkan error dan data yang terpotong", async () => {
  await expect(fetchAll("sesi", async () => ({ data: null, count: null, error: { message: "putus" } }))).rejects.toThrow("putus");
  await expect(fetchAll("sesi", async () => ({ data: [], count: 5, error: null }))).rejects.toThrow("0 dari 5");
});
