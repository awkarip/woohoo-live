import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BrandMark } from "@/components/BrandMark";
import { APP_NAME } from "@/lib/app-name";
import { ROUTES } from "@/lib/routes";
import { isDemoMode } from "@/lib/supabase/env";
import { createDataClient } from "@/lib/supabase/server";
import { LoginForm } from "./components/LoginForm";

export async function LoginPage() {
  await connection();
  if (isDemoMode()) redirect(ROUTES.mySchedule);
  const supabase = await createDataClient();
  const { data } = await supabase.auth.getClaims();
  if (data) redirect(ROUTES.mySchedule);

  return (
    <>
      <p className="mb-5 flex items-center gap-2.5 font-bold">
        <BrandMark />
        {APP_NAME}
      </p>
      <h1 className="text-xl font-bold">Masuk</h1>
      <p className="mt-1 mb-5 text-muted">Pakai email yang didaftarkan owner agensimu.</p>
      <LoginForm />
    </>
  );
}
