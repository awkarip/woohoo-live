import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";

/**
 * Melewati RLS, jadi hanya untuk membuat akun login, yang memang tidak bisa dilakukan dengan kunci biasa.
 * Pemanggilnya wajib memeriksa dulu bahwa yang meminta adalah owner. null kalau kuncinya belum diisi di server.
 */
export function createAdminClient(): SupabaseClient | null {
  const url = getSupabaseEnv()?.url;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) return null;
  return createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
