/** Isi nota per barang. Hanya keterangan: saldo tetap memakai nominal kasnya. */
import type { Checked } from "./finance-input";
import { parseDecimal, parseMoney } from "./parse-input";
import type { CashItem } from "./types";

export const MAX_ITEMS = 50;
const MAX_NAME = 100;
const MAX_QTY = 1e6;
const MAX_PRICE = 1e12;

export const itemValue = ({ qty, price }: Pick<CashItem, "qty" | "price">) => Math.round(qty * price);
export const itemsTotal = (items: CashItem[]) => items.reduce((sum, item) => sum + itemValue(item), 0);

/** Semua isian masih teks. Baris yang kosong semua dilewati. */
export function parseItems(rows: Record<keyof CashItem, string>[], total: number): Checked<CashItem[]> {
  const fail = (error: string) => ({ ok: false as const, error });
  const items: CashItem[] = [];
  for (const row of rows) {
    const name = row.name.trim();
    if (!name && !row.price.trim()) continue;
    if (!name) return fail("Isi nama barangnya.");
    if (name.length > MAX_NAME) return fail(`Nama barang paling panjang ${MAX_NAME} huruf.`);
    const qty = parseDecimal(row.qty);
    const quantity = qty.ok ? (qty.value ?? 1) : 0;
    if (quantity <= 0 || quantity > MAX_QTY) return fail(`${name}: jumlah harus angka lebih dari 0.`);
    const price = parseMoney(row.price);
    if (!price.ok || !price.value || price.value > MAX_PRICE) return fail(`${name}: isi harga satuannya, contoh 25.000.`);
    items.push({ name, qty: quantity, price: price.value });
  }
  if (items.length > MAX_ITEMS) return fail(`Paling banyak ${MAX_ITEMS} barang.`);
  if (itemsTotal(items) > total) return fail("Total barangnya melebihi nominal transaksi.");
  return { ok: true, value: items };
}
