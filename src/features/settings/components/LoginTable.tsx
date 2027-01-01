import { Tag } from "@/components/Tag";
import { ROLE_LABELS, type Login } from "@/domain/access";
import { EditLoginDialog, type StaffOption } from "./LoginDialogs";

interface LoginTableProps {
  logins: Login[];
  /** Akun yang sedang dipakai. Tidak bisa mengubah dirinya sendiri. */
  selfId: string;
  empty: string;
  /** Karyawan yang bisa dipilih untuk akun tim, termasuk yang sudah dipakai. */
  staff?: StaffOption[];
}

export function LoginTable({ logins, selfId, empty, staff = [] }: LoginTableProps) {
  if (logins.length === 0) return <p className="py-4 text-center text-muted">{empty}</p>;
  const taken = new Set(logins.map((l) => l.staffId));
  const nameOf = new Map(staff.map((s) => [s.value, s.label]));
  return (
    <ul className="divide-y divide-line">
      {logins.map((login) => (
        <li key={login.id} className="flex items-center gap-3 py-2">
          <span className="min-w-0 flex-1">
            <b>{login.name}</b>
            <span className="ml-2 text-xs text-muted max-sm:ml-0 max-sm:block">{ROLE_LABELS[login.role]}{login.staffId && `, ${nameOf.get(login.staffId) ?? "karyawan nonaktif"}`}</span>
          </span>
          <Tag value={login.status} />
          {login.id === selfId ? <span className="px-1 text-muted">Kamu</span> : <EditLoginDialog login={login} staff={staff.filter((s) => s.value === login.staffId || !taken.has(s.value))} />}
        </li>
      ))}
    </ul>
  );
}
