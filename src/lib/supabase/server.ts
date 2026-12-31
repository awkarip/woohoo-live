import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import { getSupabaseEnv, SESSION_COOKIE } from "./env";

async function createClient(canWriteCookies: boolean): Promise<SupabaseClient> {
  const env = getSupabaseEnv();
  if (!env) throw new Error("Supabase tidak dipakai di mode contoh.");
  const store = await cookies();
  return createServerClient(env.url, env.publishableKey, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (changes) => {
        // Halaman tidak boleh menulis cookie. Sesi diperbarui di src/proxy.ts.
        if (!canWriteCookies) return;
        for (const { name, value, options } of changes) store.set(name, value, options);
      },
    },
  });
}

/** Untuk membaca dan menyimpan data. Satu client per permintaan. */
export const createDataClient = cache(() => createClient(false));

/** Untuk Server Action yang mengubah sesi login. */
export const createActionClient = () => createClient(true);
