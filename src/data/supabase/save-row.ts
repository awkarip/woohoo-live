import type { SupabaseClient } from "@supabase/supabase-js";
import type { SavedRow, SaveResult } from "../source";
import type { Viewer } from "../viewer";

const DUPLICATE = "23505";
/** Kode untuk `raise exception` di function dan trigger kita. Pesannya memang untuk pengguna. */
const RAISED = "P0001";

interface SaveRow {
  table: string;
  id: string | null;
  values: Record<string, string | number | boolean | null | object[]>;
  /** Pesan kalau namanya sudah dipakai. */
  duplicateMessage: string;
}

/** Menambah atau mengubah satu baris. Yang tidak boleh diubah pengguna akan ditolak RLS. */
export async function saveRow(supabase: SupabaseClient, viewer: Viewer, row: SaveRow): Promise<SavedRow> {
  const { data, error } = row.id
    ? await supabase.from(row.table).update(row.values).eq("id", row.id).eq("agency_id", viewer.agencyId).select("id")
    : await supabase.from(row.table).insert({ ...row.values, agency_id: viewer.agencyId }).select("id");
  if (error?.code === DUPLICATE) return { ok: false, error: row.duplicateMessage };
  if (error?.code === RAISED) return { ok: false, error: error.message };
  if (error) throw new Error(`Gagal menyimpan ${row.table}: ${error.message}`);
  // RLS menyembunyikan baris yang tidak boleh diubah, jadi hasilnya kosong tanpa error.
  const [saved] = data;
  if (!saved) return { ok: false, error: "Data tidak ditemukan. Muat ulang halaman." };
  return { ok: true, id: String(saved.id) };
}

/** Menambah beberapa baris dalam satu perintah. Kalau satu ditolak, semuanya batal. */
export async function addRows(supabase: SupabaseClient, viewer: Viewer, table: string, rows: Record<string, unknown>[]): Promise<SaveResult> {
  const { error } = await supabase.from(table).insert(rows.map((row) => ({ ...row, agency_id: viewer.agencyId })));
  if (!error) return { ok: true };
  if (error.code === RAISED) return { ok: false, error: error.message };
  throw new Error(`Gagal menambah ${table}: ${error.message}`);
}

/** Memanggil function penyimpan di database. */
export async function callSave(supabase: SupabaseClient, name: string, args: Record<string, unknown>, duplicateMessage = "Data ini baru saja disimpan orang lain. Periksa daftarnya lagi."): Promise<SaveResult> {
  const { error } = await supabase.rpc(name, args);
  if (!error) return { ok: true };
  if (error.code === RAISED) return { ok: false, error: error.message };
  if (error.code === DUPLICATE) return { ok: false, error: duplicateMessage };
  throw new Error(`Gagal menjalankan ${name}: ${error.message}`);
}
