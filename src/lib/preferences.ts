/** Pilihan tampilan per perangkat. Disimpan di cookie supaya server langsung menggambar yang benar. */
export const THEME_COOKIE = "theme";
export const SIDEBAR_COOKIE = "sidebar";
/** Hanya dibaca di mode contoh. */
export const DEMO_ROLE_COOKIE = "demo-role";

const YEAR = 31_536_000;

export function savePreference(name: string, value: string): void {
  document.cookie = `${name}=${value}; path=/; max-age=${YEAR}; samesite=lax`;
}
