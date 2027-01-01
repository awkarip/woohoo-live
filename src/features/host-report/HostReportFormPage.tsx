import Link from "next/link";
import { notFound } from "next/navigation";
import { getHostViewer } from "@/data/host-viewer";
import * as queries from "@/data/queries";
import { shiftDate, todayInJakarta } from "@/domain/calendar";
import { REPORT_MAX_DAYS } from "@/domain/live-report";
import { ROUTES } from "@/lib/routes";
import { ReportForm } from "./components/ReportForm";

/** `id` null untuk laporan baru. Yang bisa diperbaiki hanya laporan yang ditolak. */
export async function HostReportFormPage({ id }: { id: string | null }) {
  const host = await getHostViewer();
  const today = todayInJakarta();
  const [accounts, reports] = await Promise.all([queries.listHostAccounts(host), id ? queries.listOwnReports(host, shiftDate(today, -366)) : []]);
  const report = id ? reports.find((r) => r.id === id && r.status === "rejected") : null;
  if (report === undefined) notFound();

  return (
    <>
      <div>
        <Link href={ROUTES.report} className="font-semibold text-accent">
          Kembali
        </Link>
        <h1 className="mt-1 text-xl font-bold">{report ? "Perbaiki laporan" : "Isi laporan live"}</h1>
        <p className="text-muted">Salin angkanya dari ringkasan TikTok setelah live.</p>
      </div>
      {report && <p className="rounded-xl bg-danger-soft px-4 py-3 font-medium text-danger">{report.reviewNote}</p>}
      <ReportForm report={report} accounts={accounts} today={today} earliest={shiftDate(today, -REPORT_MAX_DAYS)} />
    </>
  );
}
