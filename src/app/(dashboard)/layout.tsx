import { DashboardShell } from "@/features/shell/DashboardShell";

/** Semua halaman di sini tergantung pengguna yang login, jadi tidak boleh ada yang dibuat saat build. */
export const dynamic = "force-dynamic";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
