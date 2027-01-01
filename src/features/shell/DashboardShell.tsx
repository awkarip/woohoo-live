import { cookies } from "next/headers";
import { Suspense } from "react";
import { DemoRoleSwitch } from "@/components/DemoRoleSwitch";
import { LogoutButton } from "@/components/LogoutButton";
import { getViewer, isLocalData } from "@/data/viewer";
import { ROLE_LABELS } from "@/domain/access";
import { SIDEBAR_COOKIE } from "@/lib/preferences";
import { isDemoMode } from "@/lib/supabase/env";
import { Sidebar } from "./components/Sidebar";

/** Menu, nama agensi, dan pengguna yang mengelilingi semua halaman dashboard. */
export async function DashboardShell({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const isDemo = isDemoMode();
  const isCollapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";
  const account = (
    <div className="flex items-center justify-between gap-2 border-t border-line px-3 pt-3">
      <span className="min-w-0">
        <strong className="block truncate font-semibold">{viewer.name}</strong>
        <span className="text-xs text-muted">{ROLE_LABELS[viewer.role]}</span>
      </span>
      {!isDemo && <LogoutButton />}
    </div>
  );

  return (
    <div className="min-h-screen md:flex print:block">
      <Suspense>
        <Sidebar agencyName={viewer.agencyName} role={viewer.role} startCollapsed={isCollapsed} account={account} />
      </Suspense>
      <main className="min-w-0 flex-1">
        {isDemo && (
          <p className="bg-warn-soft px-4 py-1.5 text-[13px] font-medium text-warn sm:px-6 print:hidden">
            {isLocalData() ? "Data asli, jangan dibagikan. Perubahan hilang saat server dimatikan." : "Mode contoh, semua nama dan angkanya palsu."}{" "}
            <DemoRoleSwitch active={viewer.role} />
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
