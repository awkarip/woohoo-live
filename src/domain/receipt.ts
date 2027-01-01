/** Aturan foto nota. Browser mengubah semua foto jadi JPEG kecil sebelum dikirim. */

/** Di bawah batas 1 MB Server Action, dengan ruang untuk isian lainnya. */
export const MAX_RECEIPT_BYTES = 900_000;

export const isJpeg = (bytes: Uint8Array): boolean => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

/** Ukuran foto setelah diperkecil. Perbandingannya tetap, dan foto kecil tidak dibesarkan. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
