import { BrandMark } from "@/components/BrandMark";
import { DemoRoleSwitch } from "@/components/DemoRoleSwitch";
import { LogoutButton } from "@/components/LogoutButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getHostViewer } from "@/data/host-viewer";
import { isDemoMode } from "@/lib/supabase/env";

/** Halaman host tidak punya menu dashboard, dan dibuat untuk layar HP. */
export async function HostShell({ children }: { children: React.ReactNode }) {
  const host = await getHostViewer();
  const isDemo = isDemoMode();
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex min-h-15 max-w-xl items-center gap-2.5 px-4 py-2">
          <BrandMark />
          <span className="min-w-0 flex-1 leading-tight font-bold">
            {host.hostName}
            <small className="block truncate text-xs font-normal text-muted">{host.agencyName}</small>
          </span>
          <ThemeToggle />
          {!isDemo && <LogoutButton />}
        </div>
      </header>
      {isDemo && (
        <p className="bg-warn-soft px-4 py-2 text-center text-[13px] font-medium text-warn">
          Mode contoh. <DemoRoleSwitch active="host" />
        </p>
      )}
      <main className="mx-auto max-w-xl space-y-4 px-4 pt-5 pb-16">{children}</main>
    </div>
  );
}
