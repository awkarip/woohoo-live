import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isDemoMode } from "@/lib/supabase/env";
import { createDataClient } from "@/lib/supabase/server";
import { LoginForm } from "./_components/LoginForm";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage() {
  await connection();
  if (isDemoMode()) redirect("/overview");
  const supabase = await createDataClient();
  const { data } = await supabase.auth.getClaims();
  if (data) redirect("/overview");

  return (
    <>
      <h1 className="text-xl font-bold">Masuk</h1>
      <p className="mt-1 mb-5 text-muted">Pakai email yang didaftarkan owner agensimu.</p>
      <LoginForm />
    </>
  );
}
