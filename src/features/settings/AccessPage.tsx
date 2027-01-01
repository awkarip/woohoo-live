import { Card } from "@/components/Card";
import { PageBody, PageHeader } from "@/components/PageHeader";
import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { pageTitle } from "@/lib/navigation";
import { isDemoMode } from "@/lib/supabase/env";
import { AccessMatrix } from "./components/AccessMatrix";
import { HostLoginDialog, MemberDialog } from "./components/LoginDialogs";
import { LoginTable } from "./components/LoginTable";

export async function AccessPage() {
  const viewer = await requireAccess("finance");
  const [logins, hosts, people] = await Promise.all([queries.listLogins(viewer), queries.listHosts(viewer), queries.listStaff(viewer)]);
  const taken = new Set(logins.map((l) => l.hostId));
  const free = hosts.filter((h) => h.status === "AKTIF" && !taken.has(h.id)).map((h) => ({ value: h.id, label: h.name }));
  const linked = new Set(logins.map((l) => l.staffId));
  const staff = people.filter((s) => s.status === "AKTIF" || linked.has(s.id)).map((s) => ({ value: s.id, label: s.name }));
  const team = logins.filter((l) => l.role !== "host");
  const hostLogins = logins.filter((l) => l.role === "host").toSorted((a, b) => a.name.localeCompare(b.name, "id"));

  return (
    <>
      <PageHeader {...pageTitle("settings", "access")} />
      <PageBody>
        {isDemoMode() && (
          <p className="text-muted">
            Mode contoh belum punya login, jadi akun di sini hilang saat server dimatikan. Untuk mencoba tiap role, ganti pilihan &quot;Lihat sebagai&quot; di atas.
          </p>
        )}
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card title="Akun tim" subtitle="Masuk ke dashboard sesuai rolenya." action={<MemberDialog staff={staff.filter((s) => !linked.has(s.value))} />}>
            <LoginTable logins={team} selfId={viewer.userId} empty="Belum ada akun tim." staff={staff} />
          </Card>
          <Card title="Akun host" subtitle="Hanya untuk melihat jadwal dan mengisi laporan live miliknya sendiri." action={free.length > 0 && <HostLoginDialog hosts={free} />}>
            <LoginTable logins={hostLogins} selfId={viewer.userId} empty="Belum ada akun host." />
          </Card>
        </div>
        <AccessMatrix />
      </PageBody>
    </>
  );
}
