import Link from "next/link";
import { Card } from "@/components/Card";
import { OwnSchedule } from "@/components/OwnSchedule";
import { Tag } from "@/components/Tag";
import { getHostViewer } from "@/data/host-viewer";
import { loadOwnSchedule } from "@/data/load-own-schedule";
import * as queries from "@/data/queries";
import { shiftDate, todayInJakarta } from "@/domain/calendar";
import { REPORT_STATUS_LABELS, reportHours, type LiveReport } from "@/domain/live-report";
import { formatDate, formatNumber, formatUsd } from "@/lib/format";
import { reportEditUrl, ROUTES } from "@/lib/routes";
import { readDate, readOption, type RawParams } from "@/lib/search-params";

const HISTORY_DAYS = 60;

export async function HostReportsPage({ params }: { params: RawParams }) {
  const host = await getHostViewer();
  const isSent = readOption(params, "sent", ["1", "0"], "0") === "1";
  const [reports, accounts, schedule] = await Promise.all([
    queries.listOwnReports(host, shiftDate(todayInJakarta(), -HISTORY_DAYS)),
    queries.listHostAccounts(host),
    loadOwnSchedule(readDate(params, todayInJakarta()), (from, to) => queries.listHostSchedule(host, from, to)),
  ]);
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));

  return (
    <>
      {isSent && (
        <p role="status" className="rounded-xl bg-good-soft px-4 py-3 font-semibold text-good">
          Laporan terkirim. Tinggal tunggu diperiksa talent manager.
        </p>
      )}
      {schedule && (
        <OwnSchedule {...schedule} path={ROUTES.report}>
          <Link href={ROUTES.reportNew} className="block rounded-lg bg-accent px-5 py-3 text-center text-base font-bold text-on-accent hover:bg-accent-dark">
            Isi laporan live
          </Link>
        </OwnSchedule>
      )}
      <Card title="Laporan kamu" subtitle={`${HISTORY_DAYS} hari terakhir`}>
        {reports.length === 0 ? (
          <p className="py-4 text-center text-muted">Belum ada laporan. Isi setelah selesai live.</p>
        ) : (
          <ul className="divide-y divide-line">
            {reports.map((report) => (
              <ReportItem key={report.id} report={report} username={usernames.get(report.accountId) ?? "akun lama"} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function ReportItem({ report, username }: { report: LiveReport; username: string }) {
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <b>{formatDate(report.date)}</b>
          <p className="truncate text-[13px] text-muted">
            {reportHours(report)}, @{username}
          </p>
        </div>
        <Tag value={REPORT_STATUS_LABELS[report.status]} />
      </div>
      <p className="mt-1 tabular-nums">
        {formatNumber(report.diamonds)} Diamonds, {formatUsd(report.usd)}
      </p>
      {report.status === "rejected" && (
        <div className="mt-2 rounded-lg bg-danger-soft p-3">
          <p className="font-medium text-danger">{report.reviewNote}</p>
          <Link href={reportEditUrl(report.id)} className="mt-1 inline-block py-1 font-semibold text-accent underline">
            Perbaiki laporan
          </Link>
        </div>
      )}
    </li>
  );
}
