import { Suspense } from "react";
import { LogoutButton } from "@/components/LogoutButton";
import { getViewer } from "@/data/viewer";
import { isDemoMode } from "@/lib/supabase/env";
import { NavLinks } from "./_components/NavLinks";

/** Semua halaman di sini tergantung pengguna yang login, jadi tidak boleh ada yang dibuat saat build. */
export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const isDemo = isDemoMode();

  return (
    <div className="min-h-screen md:grid md:grid-cols-[236px_minmax(0,1fr)]">
      <aside className="border-line bg-card max-md:border-b md:sticky md:top-0 md:flex md:h-screen md:flex-col md:border-r">
        <div className="flex h-15 items-center gap-2.5 border-line px-4 md:border-b">
          <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-accent font-bold text-white">
            {viewer.agencyName.charAt(0)}
          </span>
          <span className="min-w-0 flex-1 leading-tight font-bold">
            {viewer.agencyName}
            <small className="block text-xs font-normal text-muted">Pencatatan live dan kas</small>
          </span>
          {!isDemo && (
            <div className="md:hidden">
              <LogoutButton />
            </div>
          )}
        </div>
        <Suspense>
          <NavLinks isOwner={viewer.role === "owner"} />
        </Suspense>
        <div className="mt-auto hidden items-center justify-between gap-2 p-4 md:flex">
          <span className="min-w-0">
            <strong className="block truncate font-semibold">{viewer.name}</strong>
            <span className="text-xs text-muted">{viewer.role === "owner" ? "Owner" : "Officer"}</span>
          </span>
          {!isDemo && <LogoutButton />}
        </div>
      </aside>
      <main className="min-w-0">
        {isDemo && (
          <p className="bg-warn-soft px-4 py-2 text-[13px] font-medium text-warn sm:px-6">
            Mode contoh: semua nama dan angka di sini palsu. Perubahan hilang saat server dimatikan.
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
