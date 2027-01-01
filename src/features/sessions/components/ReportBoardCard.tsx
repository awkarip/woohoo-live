import Link from "next/link";
import { Card } from "@/components/Card";
import { Tag } from "@/components/Tag";
import { reportHours, type LiveReport } from "@/domain/live-report";
import type { ReportBoard } from "@/domain/report-board";
import { formatDay, formatMinutes, formatNumber, formatUsd } from "@/lib/format";
import { reviewUrl } from "@/lib/routes";
import type { PendingHost } from "../hooks/useSessionDrafts";
import { OpenManual } from "./ManualEntry";

interface ReportBoardCardProps {
  date: string;
  board: ReportBoard;
  hosts: PendingHost[];
  hostNames: Map<string, string>;
  usernames: Map<string, string>;
  /** Bulan yang sudah ditutup tidak bisa diisi lagi. */
  canFill: boolean;
}

const CELL = "p-2 whitespace-nowrap max-md:px-1.5";

/** Di HP hanya kolom penting yang tampil, supaya tombolnya selalu terlihat. Sisanya ada di halaman pemeriksaan. Isi utama Input Live: laporan yang dikirim host, lalu siapa yang belum lapor. */
export function ReportBoardCard({ date, board, hosts, hostNames, usernames, canFill }: ReportBoardCardProps) {
  const { toCheck, returned, missing, later } = board;
  const hostOf = new Map(hosts.map((h) => [h.id, h]));
  const counts = [
    [toCheck.length, "perlu dicek"],
    [returned.length, "menunggu diperbaiki host"],
    [missing.length, "belum lapor"],
    [later.length, "belum jamnya"],
  ] as const;
  const summary = counts.flatMap(([count, label]) => (count > 0 ? [`${count} ${label}`] : [])).join(", ");
  const nameOf = (id: string) => hostNames.get(id) ?? "Tidak dikenal";

  const reportRow = (report: LiveReport) => (
    <tr key={report.id}>
      <td className={`${CELL} font-bold`}>
        {nameOf(report.hostId)}
        {report.date !== date && <span className="ml-1.5 text-xs font-normal text-warn">{formatDay(report.date)}</span>}
      </td>
      <td className={`${CELL} max-md:hidden`}>{reportHours(report)}</td>
      <td className={`${CELL} max-md:hidden`}>{usernames.get(report.accountId) ?? "Tanpa akun"}</td>
      <td className={`${CELL} text-right max-md:hidden`}>{formatMinutes(report.durationMin)}</td>
      <td className={`${CELL} text-right font-semibold max-md:text-left`}>{formatNumber(report.diamonds)}</td>
      <td className={`${CELL} text-right max-md:hidden`}>{formatUsd(report.usd)}</td>
      <td className="max-w-56 min-w-32 p-2 text-[13px] max-md:hidden">
        {report.status === "rejected" ? <span className="text-muted">{report.reviewNote}</span> : <span className="line-clamp-2 text-danger" title={report.violation}>{report.violation}</span>}
      </td>
      <td className={CELL}>
        <Tag value={report.status === "rejected" ? "DITOLAK" : "PERLU DICEK"} />
      </td>
      <td className={`${CELL} text-right`}>
        {report.status === "rejected" ? (
          <Link href={reviewUrl(report.id)} className="px-1 text-[13px] font-medium text-muted hover:text-accent">
            Lihat
          </Link>
        ) : (
          <Link href={reviewUrl(report.id)} aria-label={`Periksa laporan ${nameOf(report.hostId)}`} className="inline-flex min-h-8 items-center rounded-lg bg-accent px-3 font-semibold text-on-accent hover:bg-accent-dark">
            Periksa
          </Link>
        )}
      </td>
    </tr>
  );

  const silentRow = (id: string, status: string) => {
    const host = hostOf.get(id);
    const times = [host?.initial.schedule && `Jadwal ${host.initial.schedule}`, host?.initial.checkIn && `masuk ${host.initial.checkIn}`].filter(Boolean).join(", ");
    return (
      <tr key={id}>
        <td className={`${CELL} font-bold`}>{nameOf(id)}</td>
        <td className={`${CELL} text-muted md:hidden`}>{host?.initial.schedule || "-"}</td>
        <td colSpan={6} className={`${CELL} text-muted max-md:hidden`}>
          {times || "Belum ada jadwal"}
        </td>
        <td className={CELL}>
          <Tag value={status} />
        </td>
        <td className={`${CELL} text-right`}>{canFill && <OpenManual hostId={id} hostName={nameOf(id)} />}</td>
      </tr>
    );
  };

  return (
    <Card title="Laporan dari host" subtitle={summary || "Semua host yang dijadwalkan sudah masuk datanya."}>
      {summary && (
        <div className="relative overflow-x-auto">
          <table className="w-full tabular-nums">
            <thead className="border-b border-line text-left text-xs text-muted">
              <tr>
                <th className="p-2">Host</th>
                <th className="p-2 max-md:hidden">Jam live</th>
                <th className="p-2 max-md:hidden">Akun</th>
                <th className="p-2 text-right max-md:hidden">Durasi</th>
                <th className="p-2 text-right max-md:text-left">
                  <span className="max-md:hidden">Diamonds</span>
                  <span className="md:hidden">Jadwal / koin</span>
                </th>
                <th className="p-2 text-right max-md:hidden">USD</th>
                <th className="p-2 max-md:hidden">Catatan</th>
                <th className="p-2">Status</th>
                <th className="p-2">
                  <span className="sr-only">Tindakan</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {toCheck.map(reportRow)}
              {returned.map(reportRow)}
              {missing.map((id) => silentRow(id, "BELUM LAPOR"))}
              {later.map((id) => silentRow(id, "BELUM JAMNYA"))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
