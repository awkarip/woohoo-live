import { shiftMonth } from "@/domain/calendar";

interface Page {
  data: unknown;
  count: number | null;
  error: { message: string } | null;
}

const PAGE_SIZE = 1000;

/** Wajib dipakai bersama fetchAll, supaya jumlah barisnya bisa dicocokkan. */
export const COUNT = { count: "exact" } as const;

/**
 * Mengambil semua baris, halaman demi halaman. Supabase membatasi jumlah baris per permintaan
 * tanpa pesan error, jadi tanpa ini total bisa diam-diam kurang.
 * Query wajib memakai `count: "exact"` dan urutan yang tetap.
 */
export async function fetchAll(what: string, getPage: (from: number, to: number) => PromiseLike<Page>): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (;;) {
    const { data, count, error } = await getPage(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw new Error(`Gagal membaca ${what}: ${error.message}`);
    if (!Array.isArray(data) || count === null) throw new Error(`Gagal membaca ${what}: jawaban tidak lengkap.`);
    rows.push(...data);
    if (rows.length >= count) return rows;
    if (data.length === 0) throw new Error(`Gagal membaca ${what}: hanya ${rows.length} dari ${count} baris.`);
  }
}

/** Tanggal pertama bulan itu dan bulan berikutnya. */
export const monthBounds = (month: string) => ({ start: `${month}-01`, end: `${shiftMonth(month, 1)}-01` });
