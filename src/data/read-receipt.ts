import type { Checked } from "@/domain/finance-input";
import { isJpeg, MAX_RECEIPT_BYTES } from "@/domain/receipt";

/** Diperiksa dari isinya, bukan dari nama atau tipe yang dikirim browser. */
export async function readReceipt(photo: File): Promise<Checked<Uint8Array<ArrayBuffer>>> {
  if (photo.size === 0) return { ok: false, error: "Pilih fotonya dulu." };
  if (photo.size > MAX_RECEIPT_BYTES) return { ok: false, error: "Fotonya terlalu besar." };
  const bytes = new Uint8Array(await photo.arrayBuffer());
  return isJpeg(bytes) ? { ok: true, value: bytes } : { ok: false, error: "Fotonya tidak bisa dibaca. Coba foto lain." };
}
