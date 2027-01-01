import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ROUTES } from "@/lib/routes";
import { getSupabaseEnv, SESSION_COOKIE } from "@/lib/supabase/env";

/**
 * Memperbarui sesi login dan mengarahkan yang belum login ke /login.
 * Ini bukan penjaga data. Hak akses tetap diperiksa getViewer() dan RLS.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const env = getSupabaseEnv();
  if (!env) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.publishableKey, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (changes, headers) => {
        for (const { name, value } of changes) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of changes) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (data || request.nextUrl.pathname === ROUTES.login) return response;

  const redirect = NextResponse.redirect(new URL(ROUTES.login, request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  // webhook/ dipanggil mesin tanpa login. Kuncinya diperiksa di database.
  // Ikon tab juga dipakai di halaman masuk.
  matcher: ["/((?!webhook/|_next/static|_next/image|favicon.ico|icon.png|apple-icon.png).*)"],
};
