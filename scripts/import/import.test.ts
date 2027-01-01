/** Semua nama dan angka di sini palsu. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildExcel } from "../../src/lib/excel";
import { convertWorkbook, excelDate, type ImportData } from "./convert";
import { readWorkbook, type CellValue, type Row, type Workbook } from "../../src/lib/read-workbook";
import { isClean, reconcile } from "./reconcile";
import { openMemoryTarget, type ImportTarget } from "./targets";

const OCT_1 = 46296;
const HOUR = 1 / 24;
const LETTERS = "ABCDEFGHIJKLMNOPQRS";

const sheet = (...lines: (CellValue | null)[][]): Row[] =>
  lines.map((line, i) => ({
    number: i + 1,
    cells: Object.fromEntries(line.flatMap((value, column) => (value === null ? [] : [[LETTERS[column] ?? "", value]]))),
  }));

function fakeWorkbook(): Workbook {
  const settings = sheet(["Pengaturan"], [], [], ["Parameter"], ["Kurs", 16500, null, null, "HADIR", null, OCT_1, 1000], ["Lain", 1, null, null, null, null, "Isi tanggal 1"]);
  return new Map([
    ["Host", sheet(["ID Host", "Nama"], ["H01", "ALYA", "KONTRAK", "AKTIF"], ["H02", "BUNGA", "BELUM DIISI", "NONAKTIF", "keluar"])],
    ["Akun", sheet(["ID Akun", "Username"], ["AK01", "alya.live", "AKTIF"], ["AK02", "bunga_", "PERLU KONFIRMASI"])],
    ["Kategori", sheet(["Kategori", "Tipe"], ["CASH MASUK", "Pemasukan", "PEMASUKAN"], ["Biaya Gaji Host", "Pengeluaran", "HARIAN"], ["Kasbon Host", "Pengeluaran", "HARIAN"], ["Biaya Event", "Pengeluaran", "EVENT"])],
    ["Pengaturan", settings],
    ["Detail Cek", sheet(["ID"], ["S0004"])],
    ["Cek Total", sheet(["Cek total migrasi Oktober 2026"], ["Total koin", 1770], ["Total durasi", 9 * HOUR], ["Hari hadir", 2], ["Terlambat", HOUR / 6], ["Saldo akhir", 5813], ["ALYA", 1700])],
    [
      "Sesi",
      sheet(
        ["ID Sesi", "Tanggal"],
        // Hadir dengan dua akun
        ["S0001", OCT_1, "H01", "AK01", "AK02", "HADIR", 6 * HOUR, 6 * HOUR + HOUR / 6, 8 * HOUR, 1000, "39%+39,50%", 4.01, HOUR, 500, null, 2, "jelas", "alya, bunga", 5],
        // Libur, tapi ada koin
        ["S0002", OCT_1, "H02", "AK02", null, "LIBUR", 6 * HOUR, null, null, 70, 0.395, 0.28],
        // Status kosong
        ["S0003", OCT_1 + 30, "H02", null, null, null, 7 * HOUR],
        // Hadir tanpa jam masuk dan tanpa akun
        ["S0004", OCT_1 + 1, "H01", null, null, "HADIR", 6 * HOUR, null, null, 200],
      ),
    ],
    [
      "Kas",
      sheet(
        ["ID Kas", "Tanggal"],
        ["K0001", OCT_1, "Setoran", "CASH MASUK", "Pemasukan", 1, 5000, null, 10],
        ["K0002", OCT_1, "Gaji", "Biaya Gaji Host", "Pengeluaran", 2, 250, null, 11],
        // Tipe berbeda dari kategorinya
        ["K0003", OCT_1, "Event", "Biaya Event", "Pemasukan", 1, 313, null, 12],
        // Nominal kosong
        ["K0004", OCT_1, "Rapat", "Biaya Event", "Pengeluaran", 1, null, null, 13, "nominal belum ada"],
      ),
    ],
  ]);
}

/** Mengganti satu sel di workbook palsu. */
function withCell(name: string, rowNumber: number, column: string, value: CellValue): Workbook {
  const workbook = fakeWorkbook();
  const row = workbook.get(name)?.find((r) => r.number === rowNumber);
  if (row) row.cells[column] = value;
  return workbook;
}

describe("membaca file Excel", () => {
  it("menghasilkan nilai mentah: tanggal dan durasi tetap angka", async () => {
    const file = await buildExcel([
      {
        name: "Sesi & Kas",
        columns: [
          { title: "Nama", kind: "text", width: 9 },
          { title: "Tanggal", kind: "date", width: 9 },
          { title: "Durasi", kind: "duration", width: 9 },
        ],
        rows: [["A & <B>", "2026-10-01", 90], [null, "2026-10-02", null]],
      },
    ]);
    const rows = readWorkbook(new Uint8Array(file)).get("Sesi & Kas");
    expect(rows?.[1]).toEqual({ number: 2, cells: { A: "A & <B>", B: OCT_1, C: 0.0625 } });
    expect(rows?.[2]).toEqual({ number: 3, cells: { B: OCT_1 + 1 } });
  });

  it("mengubah nomor seri menjadi tanggal", () => {
    expect([excelDate(46296), excelDate(46326), excelDate(46388)]).toEqual(["2026-10-01", "2026-10-31", "2027-01-01"]);
  });
});

describe("mengubah data", () => {
  it("mempertahankan data yang janggal dan menandainya", () => {
    const { sessions, cash, categories, rates, opening } = convertWorkbook(fakeWorkbook());
    expect(sessions.map((s) => [s.code, s.status, s.needs_review])).toEqual([
      ["S0001", "HADIR", false],
      ["S0002", "LIBUR", true],
      ["S0003", null, true],
      ["S0004", "HADIR", true],
    ]);
    expect(sessions[0]).toMatchObject({ schedule_min: 360, check_in_min: 370, original_account: "alya, bunga", source_row: 5 });
    expect(sessions[1]?.accounts).toEqual([{ slot: 1, account_code: "AK02", duration_min: null, coins: 70, usd: 0.28, violation: "39,5%" }]);
    expect(sessions[2]?.accounts).toEqual([]);
    expect(cash[2]).toMatchObject({ category_name: "Biaya Event", type: "income" });
    expect(cash[3]).toMatchObject({ amount: 0, needs_review: true, note: "nominal belum ada" });
    expect(categories.filter((c) => c.is_sensitive).map((c) => c.name)).toEqual(["Biaya Gaji Host", "Kasbon Host"]);
    expect([rates, opening]).toEqual([[{ month: "2026-10-01", usd_rate: 16500 }], { month: "2026-10-01", amount: 1000 }]);
  });

  it("memakai kurs per bulan kalau ada", () => {
    const workbook = withCell("Pengaturan", 5, "I", 18000);
    workbook.get("Pengaturan")?.push({ number: 9, cells: { G: OCT_1 + 31, H: 5, I: 18100 } });
    const { rates, opening } = convertWorkbook(workbook);
    expect(rates).toEqual([{ month: "2026-10-01", usd_rate: 18000 }, { month: "2026-11-01", usd_rate: 18100 }]);
    expect(opening?.amount).toBe(1000);
  });

  it("kurs yang sama di bulan berikutnya tidak ikut, supaya kurs baru terus berlaku", () => {
    const workbook = withCell("Pengaturan", 5, "I", 18000);
    workbook.get("Pengaturan")?.push({ number: 9, cells: { G: OCT_1 + 31, H: 5, I: 18000 } });
    expect(convertWorkbook(workbook).rates).toEqual([{ month: "2026-10-01", usd_rate: 18000 }]);
  });

  it.each([
    ["host yang tidak dikenal", "Sesi", 2, "C", "H99", /H99/],
    ["akun yang tidak dikenal", "Sesi", 2, "D", "AK99", /AK99/],
    ["status yang tidak dikenal", "Sesi", 2, "F", "BOLOS", /kolom F/],
    ["koin berupa teks", "Sesi", 2, "J", "#REF!", /kolom J harus angka/],
    ["durasi tidak pas menit", "Sesi", 2, "I", 0.3333, /tidak pas ke menit/],
    ["kode ganda", "Sesi", 3, "A", "S0001", /S0001 muncul/],
    ["host dua kali sehari", "Sesi", 3, "C", "H01", /H01 2026-10-01 muncul/],
    ["kategori yang tidak dikenal", "Kas", 2, "D", "Lain", /kategori/],
    ["susunan tab berubah", "Sesi", 1, "A", "Kode", /susunannya berbeda/],
  ])("menolak %s", (_, name, row, column, value, message) => {
    expect(() => convertWorkbook(withCell(name, row, column, value))).toThrow(message);
  });
});

describe("impor ke database", () => {
  let target: Awaited<ReturnType<typeof openMemoryTarget>>;
  let workbook: Workbook;
  let data: ImportData;
  beforeAll(async () => {
    target = await openMemoryTarget();
  }, 60_000);
  afterAll(() => target.close());
  beforeEach(async () => {
    workbook = fakeWorkbook();
    data = convertWorkbook(workbook);
    // Agensi baru untuk setiap tes, di database yang sama.
    target = await openMemoryTarget(target.db);
  });
  const check = async (t: ImportTarget) => reconcile(workbook, data, await t.read());

  it("semua baris dan total cocok, termasuk tab Cek Total", async () => {
    expect(await target.save(data)).toEqual({ hosts: 2, accounts: 2, categories: 4, sessions: 4, cash: 4, rates: 1 });
    const result = await check(target);
    expect(result.differences).toEqual([]);
    expect(result.checks.filter((c) => Math.abs(c.expected - c.actual) >= 0.005)).toEqual([]);
    expect(result.checks.filter((c) => c.label.startsWith("Cek Total"))).toHaveLength(6);
    expect(isClean(result)).toBe(true);
  });

  it("dijalankan ulang tidak menggandakan dan tidak menimpa perbaikan di aplikasi", async () => {
    await target.save(data);
    await target.db.query("update public.live_sessions set note = 'diperbaiki' where code = 'S0001'");
    await target.db.query("delete from public.live_session_accounts where slot = 2");
    expect(await target.save(data)).toEqual({ hosts: 0, accounts: 0, categories: 0, sessions: 0, cash: 0, rates: 0 });

    const snapshot = await target.read();
    const first = snapshot.sessions.find((s) => s.code === "S0001");
    expect([first?.note, first?.accounts.length]).toEqual(["diperbaiki", 1]);
    const result = await check(target);
    expect(result.differences).toEqual(["sesi S0001 berbeda dari file"]);
    expect(isClean(result)).toBe(false);
  });

  it("data tertukar ketahuan walau totalnya tetap sama", async () => {
    await target.save(data);
    const snapshot = await target.read();
    const [a, b] = [snapshot.sessions.find((s) => s.code === "S0001"), snapshot.sessions.find((s) => s.code === "S0002")];
    if (a && b) [a.hostId, b.hostId] = [b.hostId, a.hostId];
    const result = reconcile(workbook, data, snapshot);
    expect(result.checks.filter((c) => c.expected !== c.actual).map((c) => c.label)).toEqual(["Cek Total: koin H01"]);
    expect(result.differences).toEqual(["sesi S0001 berbeda dari file", "sesi S0002 berbeda dari file"]);
  });

  it("satu baris rusak membatalkan semuanya", async () => {
    const broken = { ...data, cash: data.cash.map((k, i) => (i === 3 ? { ...k, category_name: "Tidak ada" } : k)) };
    await expect(target.save(broken)).rejects.toThrow();
    const snapshot = await target.read();
    expect([snapshot.hosts, snapshot.sessions, snapshot.cash]).toEqual([[], [], []]);
  });

  it("akun yang tidak dikenal tidak diam-diam menjadi kosong", async () => {
    const [first, ...rest] = data.sessions;
    if (first?.accounts[0]) first.accounts[0].account_code = "AK77";
    await expect(target.save({ ...data, sessions: first ? [first, ...rest] : rest })).rejects.toThrow(/AK77 tidak dikenal/);
  });

  it("tidak bisa dipanggil pengguna", async () => {
    const attempt = target.db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select public.import_agency_data(gen_random_uuid(), '{}')");
    });
    await expect(attempt).rejects.toThrow(/permission denied/);
  });
});
