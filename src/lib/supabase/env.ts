import type { CookieOptions } from "@supabase/ssr";

export interface SupabaseEnv {
  url: string;
  publishableKey: string;
}

/**
 * Pengaturan Supabase, atau null untuk mode contoh.
 * Di produksi, pengaturan yang kosong adalah kesalahan. Jangan sampai data palsu tampil diam-diam.
 */
export function getSupabaseEnv(): SupabaseEnv | null {
  if (process.env.DEMO_MODE === "true") return null;
  const url = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (url && publishableKey) return { url, publishableKey };
  if (!url && !publishableKey && process.env.NODE_ENV !== "production") return null;
  throw new Error("SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY harus diisi keduanya.");
}

export const isDemoMode = (): boolean => getSupabaseEnv() === null;

/** Sesi hanya dibaca server, jadi tidak perlu bisa diakses JavaScript di browser. */
export const SESSION_COOKIE: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
