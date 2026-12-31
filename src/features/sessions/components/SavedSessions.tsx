import { Tag } from "@/components/Tag";
import { latenessMinutes, totalCoins, totalDuration } from "@/domain/session";
import type { LiveSession } from "@/domain/types";
import { formatMinutes, formatNumber } from "@/lib/format";
import { EditSession, type AccountOption } from "./EditSession";

interface SavedSessionsProps {
  sessions: LiveSession[];
  hostNames: Map<string, string>;
  accounts: AccountOption[];
}

const orDash = (value: number, format: (value: number) => string) => (value ? format(value) : "-");

export function SavedSessions({ sessions, hostNames, accounts }: SavedSessionsProps) {
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  const accountsOf = (session: LiveSession) =>
    session.accounts.map((a) => usernames.get(a.accountId ?? "") ?? "Tanpa akun").join(", ");

  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-left text-xs text-muted">
          <tr>
            <th className="p-2">Host</th>
            <th className="p-2">Status</th>
            <th className="p-2">Akun</th>
            <th className="p-2 text-right">Terlambat</th>
            <th className="p-2 text-right">Durasi</th>
            <th className="p-2 text-right">Koin</th>
            <th className="p-2">
              <span className="sr-only">Ubah</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sessions.map((session) => (
            <tr key={session.id}>
              <td className="p-2 font-bold">{hostNames.get(session.hostId) ?? "Tidak dikenal"}</td>
              <td className="p-2">
                <Tag value={session.status} />
              </td>
              <td className="p-2">{accountsOf(session)}</td>
              <td className="p-2 text-right">{orDash(latenessMinutes(session), formatMinutes)}</td>
              <td className="p-2 text-right">{orDash(totalDuration(session), formatMinutes)}</td>
              <td className="p-2 text-right">{orDash(totalCoins(session), formatNumber)}</td>
              <td className="p-2 text-right">
                <EditSession session={session} hostName={hostNames.get(session.hostId) ?? "Tidak dikenal"} accounts={accounts} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
