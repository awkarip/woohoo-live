/**
 * Impor dari WOOHOO MASTER (.xlsx).
 *
 * Uji di memori, tidak menyentuh database mana pun:
 *   npm run db:import -- "D:\\folder\\WOOHOO_MASTER.xlsx"
 *
 * Tulis ke Supabase, setelah uji di memori lulus:
 *   npm run db:import -- "D:\\folder\\WOOHOO_MASTER.xlsx" --write --agency "NAMA AGENSI" --project KODE_PROYEK
 *
 * Laporan hanya menyebut kode, bukan nama host.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { convertWorkbook, type ImportData } from "./convert";
import { readWorkbook, type Workbook } from "../../src/lib/read-workbook";
import { isClean, reconcile } from "./reconcile";
import { openMemoryTarget, openSupabaseTarget, type ImportTarget } from "./targets";

const MAX_SHOWN = 20;
const print = (line = "") => process.stdout.write(`${line}\n`);
const format = (value: number) => value.toLocaleString("id-ID", { maximumFractionDigits: 2 });

async function run(name: string, target: ImportTarget, workbook: Workbook, data: ImportData): Promise<boolean> {
  print(`\n== ${name} ==`);
  const added = await target.save(data);
  print(`Baris baru: ${Object.entries(added).map(([table, count]) => `${table} ${count}`).join(", ")}`);

  const result = reconcile(workbook, data, await target.read());
  for (const { label, expected, actual } of result.checks) {
    const matches = Math.abs(expected - actual) < 0.005;
    print(`${matches ? "COCOK " : "BEDA  "} ${label}: ${format(actual)}${matches ? "" : ` (seharusnya ${format(expected)})`}`);
  }
  for (const difference of result.differences.slice(0, MAX_SHOWN)) print(`BEDA   ${difference}`);
  if (result.differences.length > MAX_SHOWN) print(`... dan ${result.differences.length - MAX_SHOWN} perbedaan lain`);

  const clean = isClean(result);
  print(clean ? "HASIL: semua cocok, termasuk setiap baris." : "HASIL: GAGAL, ada yang tidak cocok.");
  return clean;
}

async function main(): Promise<boolean> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { write: { type: "boolean" }, agency: { type: "string" }, project: { type: "string" } },
  });
  const [path] = positionals;
  if (!path) throw new Error("Tulis lokasi file .xlsx yang mau diimpor.");

  const workbook = readWorkbook(readFileSync(path));
  const data = convertWorkbook(workbook);
  const review = data.sessions.filter((s) => s.needs_review).length + data.cash.filter((k) => k.needs_review).length;
  print(`Terbaca: ${data.sessions.length} sesi, ${data.cash.length} transaksi kas, ${data.hosts.length} host, ${data.accounts.length} akun.`);
  print(`${review} baris ditandai perlu dicek. Isinya tidak diubah.`);
  print(`Disembunyikan dari manager: ${data.categories.filter((c) => c.is_sensitive).map((c) => c.name).join(", ")}`);

  const memory = await openMemoryTarget();
  const passed = await run("Uji di memori", memory, workbook, data);
  await memory.close();
  if (!passed || !values.write) return passed;

  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secretKey } = process.env;
  if (!url || !secretKey) throw new Error("Isi SUPABASE_URL dan SUPABASE_SECRET_KEY di .env.local dulu.");
  if (!values.agency || !values.project) throw new Error("--write butuh --agency dan --project.");
  // Pengaman salah proyek: kodenya harus diketik ulang, tidak cukup dari .env.local.
  if (new URL(url).hostname.split(".")[0] !== values.project) throw new Error("--project tidak sama dengan SUPABASE_URL di .env.local.");
  return run(`Supabase ${values.project}`, await openSupabaseTarget(url, secretKey, values.agency), workbook, data);
}

try {
  process.exitCode = (await main()) ? 0 : 1;
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
