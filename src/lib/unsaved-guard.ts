/**
 * Mencegah isian hilang saat pindah halaman. Form yang punya isian memasang penjaga,
 * dan semua yang memindahkan halaman lewat kode memanggil requestNavigation().
 */
type Guard = (go: () => void, cancel: () => void) => void;

let guard: Guard | null = null;

/** Memasang penjaga. Hasilnya function untuk melepasnya. */
export function setUnsavedGuard(next: Guard): () => void {
  guard = next;
  return () => {
    if (guard === next) guard = null;
  };
}

export function requestNavigation(go: () => void, cancel: () => void = () => undefined): void {
  if (guard) guard(go, cancel);
  else go();
}
