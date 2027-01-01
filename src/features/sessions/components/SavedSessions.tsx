import Link from "next/link";
import { Fragment } from "react";
import { Tag } from "@/components/Tag";
import { latenessMinutes, sessionUsdProblem, totalCoins, totalDuration } from "@/domain/session";
import type { SessionSync } from "@/domain/session-sync";
import type { LiveSession } from "@/domain/types";
import { formatMinutes, formatNumber } from "@/lib/format";
import { reviewUrl } from "@/lib/routes";
import { EditSession, type AccountOption } from "./EditSession";
import { ReviewCell } from "./ReviewCell";
import { SyncNotice } from "./SyncNotice";

interface SavedSessionsProps {
  sessions: LiveSession[];
  hostNames: Map<string, string>;
  accounts: AccountOption[];
  /** Yang berbeda dari Absensi, per id sesi. */
  syncs: Map<string, SessionSync>;
  /** Laporan host yang mengisi sesinya, per id sesi. Yang tidak ada berarti diisi tim. */
  reportOf: Map<string, string>;
  canEdit: boolean;
  canReview: boolean;
}

const orDash = (value: number, format: (value: number) => string) => (value ? format(value) : "-");

export function SavedSessions({ sessions, hostNames, accounts, syncs, reportOf, canEdit, canReview }: SavedSessionsProps) {
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  const accountsOf = (session: LiveSession) =>
    session.accounts.map((a) => usernames.get(a.accountId ?? "") ?? "Tanpa akun").join(", ");

  const nameOf = (session: LiveSession) => hostNames.get(session.hostId) ?? "Tidak dikenal";

  return (
    <div className="relative overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead className="border-b border-line text-left text-xs text-muted">
          <tr>
            <th className="p-2">Host</th>
            <th className="p-2">Status</th>
            <th className="p-2">Akun</th>
            <th className="p-2 text-right">Terlambat</th>
            <th className="p-2 text-right">Durasi</th>
            <th className="p-2 text-right">Koin</th>
            <th className="p-2">Sumber</th>
            <th className="p-2">Pemeriksaan</th>
            <th className="p-2">
              <span className="sr-only">Ubah</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sessions.map((session) => {
            const sync = syncs.get(session.id);
            const reportId = reportOf.get(session.id);
            return (
              <Fragment key={session.id}>
                <tr className={sync && "border-b-0!"}>
                  <td className="p-2 font-bold">{nameOf(session)}</td>
                  <td className="p-2">
                    <Tag value={session.status} />
                    {session.note && <span className="mt-0.5 block max-w-48 text-xs text-muted">{session.note}</span>}
                  </td>
                  <td className="p-2">{accountsOf(session)}</td>
                  <td className="p-2 text-right">
                    {orDash(latenessMinutes(session), formatMinutes)}
                  </td>
                  <td className="p-2 text-right">{orDash(totalDuration(session), formatMinutes)}</td>
                  <td className="p-2 text-right">
                    {orDash(totalCoins(session), formatNumber)}
                    {session.review?.result !== "approved" && <span className="ml-auto block max-w-52 text-xs text-warn">{sessionUsdProblem(session)}</span>}
                  </td>
                  <td className="p-2 whitespace-nowrap text-muted">
                    {reportId ? <Link href={reviewUrl(reportId)} className="text-accent hover:underline">Laporan host</Link> : "Diisi tim"}
                  </td>
                  <td className="p-2">
                    <ReviewCell session={session} hostName={nameOf(session)} canReview={canReview} />
                  </td>
                  <td className="p-2 text-right">
                    {canEdit && <EditSession session={session} hostName={nameOf(session)} accounts={accounts} />}
                  </td>
                </tr>
                {sync && (
                  <tr>
                    <td colSpan={9} className="px-2 pb-2">
                      <SyncNotice session={session} sync={sync} hostName={nameOf(session)} canEdit={canEdit} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
