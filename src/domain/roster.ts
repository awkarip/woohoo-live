/** Aturan nama host dan username akun. */

export const HOST_TYPES = ["KONTRAK", "PROBATION", "TRAINING", "BELUM DIISI"] as const;
/** Status yang bisa dipilih pengguna. PERLU KONFIRMASI hanya berasal dari impor. */
export const EDITABLE_STATUSES = ["AKTIF", "NONAKTIF"] as const;

const MAX_LENGTH = 60;

export type NameResult = { ok: true; value: string } | { ok: false; error: string };

/** Nama host disimpan huruf besar dengan spasi tunggal. */
export function parseHostName(text: string): NameResult {
  const value = text.trim().replace(/\s+/g, " ").toUpperCase();
  if (!value) return { ok: false, error: "Nama wajib diisi." };
  if (value.length > MAX_LENGTH) return { ok: false, error: `Nama paling panjang ${MAX_LENGTH} huruf.` };
  return { ok: true, value };
}

/** Username TikTok disimpan huruf kecil tanpa @. */
export function parseUsername(text: string): NameResult {
  const value = text.trim().replace(/^@/, "").toLowerCase();
  if (!value) return { ok: false, error: "Username wajib diisi." };
  if (value.length > MAX_LENGTH) return { ok: false, error: `Username paling panjang ${MAX_LENGTH} huruf.` };
  if (!/^[a-z0-9._]+$/.test(value)) {
    return { ok: false, error: "Username hanya boleh huruf, angka, titik, dan garis bawah." };
  }
  return { ok: true, value };
}

/**
 * Nama yang mungkin orang atau akun yang sama, misalnya MARSYA dan MARYSA atau `alya` dan `alya_`.
 * Ini hanya peringatan. Nama yang persis sama ditolak saat menyimpan.
 */
export function findSimilarName(name: string, existing: string[]): string | null {
  return existing.find((other) => isSimilar(plain(name), plain(other))) ?? null;
}

const plain = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

function isSimilar(a: string, b: string): boolean {
  if (a === b) return a !== "";
  // Nama pendek seperti UMI dan AMI wajar beda satu huruf, jadi tidak diperingatkan.
  if (Math.min(a.length, b.length) < 5) return false;
  return isOneEditApart(a, b);
}

/** Beda satu huruf: diganti, ditambah, dihapus, atau dua huruf bersebelahan tertukar. */
function isOneEditApart(a: string, b: string): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.length - short.length > 1) return false;
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  if (short.length !== long.length) return short.slice(i) === long.slice(i + 1);
  const isReplaced = short.slice(i + 1) === long.slice(i + 1);
  const isSwapped = short[i] === long[i + 1] && short[i + 1] === long[i] && short.slice(i + 2) === long.slice(i + 2);
  return isReplaced || isSwapped;
}
