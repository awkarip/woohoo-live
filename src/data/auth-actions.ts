"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { ROUTES } from "@/lib/routes";
import { isDemoMode } from "@/lib/supabase/env";
import { createActionClient } from "@/lib/supabase/server";

export interface LoginState {
  error: string;
  /** Dikembalikan supaya pengguna tidak perlu mengetik ulang email. */
  email: string;
}

const credentials = z.object({ email: z.email(), password: z.string().min(1).max(200) });

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  if (isDemoMode()) redirect(ROUTES.mySchedule);

  const typed = form.get("email");
  const email = typeof typed === "string" ? typed.trim() : "";
  const parsed = credentials.safeParse({ email, password: form.get("password") });
  if (!parsed.success) return { email, error: "Isi email dan password dengan benar." };

  const supabase = await createActionClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { email, error: loginMessage(error.status) };
  redirect(ROUTES.mySchedule);
}

export async function logout(): Promise<void> {
  if (!isDemoMode()) {
    const supabase = await createActionClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw new Error(`Gagal keluar: ${error.message}`);
  }
  redirect(ROUTES.login);
}

/** Tidak menyebut apakah emailnya terdaftar, supaya daftar pengguna tidak bisa ditebak. */
function loginMessage(status: number | undefined): string {
  if (status === 429) return "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.";
  if (status === 400) return "Email atau password salah.";
  return "Server login tidak bisa dihubungi. Coba lagi sebentar.";
}
