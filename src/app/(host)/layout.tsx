import { HostShell } from "@/features/host-report/HostShell";

/** Isinya tergantung host yang login, jadi tidak boleh ada yang dibuat saat build. */
export const dynamic = "force-dynamic";

export default function HostLayout({ children }: { children: React.ReactNode }) {
  return <HostShell>{children}</HostShell>;
}
