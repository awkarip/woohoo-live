import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ROUTES } from "@/lib/routes";
import { isDemoMode } from "@/lib/supabase/env";
import { createDataClient } from "@/lib/supabase/server";
import { LoginForm } from "./components/LoginForm";

export async function LoginPage() {
  await connection();
  if (isDemoMode()) redirect(ROUTES.overview);
  const supabase = await createDataClient();
  const { data } = await supabase.auth.getClaims();
  if (data) redirect(ROUTES.overview);

  return (
    <>
      <h1 className="text-xl font-bold">Masuk</h1>
      <p className="mt-1 mb-5 text-muted">Pakai email yang didaftarkan owner agensimu.</p>
      <LoginForm />
    </>
  );
}
