/**
 * Menyiapkan data asli untuk dicoba di komputer sendiri. Tidak menyentuh database mana pun.
 *   npm run data:local -- "/folder/WOOHOO MASTER.xlsx" "/folder/di-luar-repo/woohoo.json" [tambahan.json]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { netCash, sumCash } from "../../src/domain/finance";
import { readWorkbook } from "../../src/lib/read-workbook";
import { convertWorkbook } from "../import/convert";
import { buildLocalData, type LocalExtras } from "./build";

const [source, target, extras] = process.argv.slice(2);
if (!source || !target) throw new Error("Tulis lokasi file .xlsx dan lokasi hasilnya.");
if (!relative(process.cwd(), resolve(target)).startsWith("..")) throw new Error("Simpan hasilnya di luar repo, karena isinya data asli.");

const data = buildLocalData(convertWorkbook(readWorkbook(readFileSync(source))), extras ? (JSON.parse(readFileSync(extras, "utf8")) as LocalExtras) : {});
writeFileSync(target, JSON.stringify(data), { mode: 0o600 });
const print = (label: string, value: number) => process.stdout.write(`${label}: ${value.toLocaleString("id-ID")}\n`);
print("Sesi", data.sessions.length);
print("Koin", data.sessions.reduce((sum, s) => sum + s.accounts.reduce((total, a) => total + a.coins, 0), 0));
print("Kas", data.cash.length);
print("Uang masuk", sumCash(data.cash, "income"));
print("Uang keluar", sumCash(data.cash, "expense"));
print("Saldo akhir", data.opening.amount + netCash(data.cash));
