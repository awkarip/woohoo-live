import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/Card";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { BORDERED_BUTTON } from "@/components/styles";
import { Tag } from "@/components/Tag";
import { loadReportReview } from "@/data/load-report";
import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { monthOf } from "@/domain/calendar";
import { REPORT_PHOTOS, REPORT_STATUS_LABELS, reportHours } from "@/domain/live-report";
import { usdProblem } from "@/domain/session";
import { formatDate, formatMinutes, formatNumber, formatPercent, formatUsd } from "@/lib/format";
import { reportPhotoUrl, reviewUrl, ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import { ReviewActions } from "./components/ReviewActions";

export async function ReportReviewPage({ id }: { id: string }) {
  const viewer = await requireAccess("live");
  const report = await queries.getReport(viewer, id);
  if (!report) notFound();
  const [review, hosts, accounts, isClosed, waiting] = await Promise.all([
    loadReportReview(viewer, report),
    queries.listHosts(viewer),
    queries.listAccounts(viewer),
    queries.isMonthClosed(viewer, monthOf(report.date)),
    queries.listPendingReports(viewer),
  ]);
  const hostName = hosts.find((h) => h.id === report.hostId)?.name ?? "Tidak dikenal";
  const unusualUsd = usdProblem({ coins: report.diamonds, usd: report.usd, violation: `${report.rewardPct}%` });
  const others = waiting.filter((r) => r.id !== report.id);
  const details = [
    ["Tanggal", formatDate(report.date)],
    ["Akun", `@${accounts.find((a) => a.id === report.accountId)?.username ?? "tidak dikenal"}`],
    ["Jam live", reportHours(report)],
    ["Durasi", formatMinutes(report.durationMin)],
    ["Diamonds", formatNumber(report.diamonds)],
    ["USD", formatUsd(report.usd)],
    ["Rewards", formatPercent(report.rewardPct)],
    ["Penonton puncak", formatNumber(report.peakViewers)],
    ["Follower baru", formatNumber(report.newFollowers)],
    ["Pelanggaran", report.violation || "Tidak ada"],
    ["Catatan", report.note || "-"],
  ] as const;

  return (
    <>
      <PageHeader title={`Laporan ${hostName}`}>
        <Link href={hrefWith(ROUTES.sessions, { date: report.date })} className="font-semibold text-accent">
          Kembali ke Input Live
        </Link>
        {others[0] && (
          <Link href={reviewUrl(others[0].id)} className={BORDERED_BUTTON}>
            Laporan berikutnya ({others.length})
          </Link>
        )}
      </PageHeader>
      <PageBody>
        <div className="grid gap-5 xl:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] xl:items-start">
          <Card title="Angka dari host" action={<Tag value={REPORT_STATUS_LABELS[report.status]} />}>
            <dl className="divide-y divide-line">
              {details.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2">
                  <dt className="shrink-0 text-muted">{label}</dt>
                  <dd className={`text-right font-semibold break-words tabular-nums ${label === "Pelanggaran" && report.violation ? "text-danger" : ""}`}>{value}</dd>
                </div>
              ))}
            </dl>
            {unusualUsd && <p className="mt-3 rounded-lg bg-warn-soft p-3 font-medium text-warn">{unusualUsd}. Cocokkan lagi dengan SS Rewards.</p>}
            {review.overlaps.length > 0 && (
              <p className="mt-3 rounded-lg bg-warn-soft p-3 font-medium text-warn">
                Jamnya bertabrakan dengan laporan lain: {review.overlaps.map((r) => `${formatDate(r.date)} ${reportHours(r)}`).join(", ")}.
              </p>
            )}
            {report.reviewNote && <p className="mt-3 rounded-lg bg-danger-soft p-3 font-medium text-danger">Ditolak: {report.reviewNote}</p>}
            {report.status === "pending" && !isClosed && <ReviewActions id={report.id} hostName={hostName} effect={review.effect} schedule={review.schedule} checkIn={review.checkIn} />}
            {report.status === "pending" && isClosed && <p className="mt-3 text-muted">Bulan ini sudah tutup buku, jadi laporannya tidak bisa diperiksa.</p>}
          </Card>
          <Card title="Bukti SS" subtitle="Cocokkan angkanya. Klik foto untuk memperbesar.">
            <div className="grid gap-4 sm:grid-cols-3">
              {REPORT_PHOTOS.map(({ kind, label }) => (
                <figure key={kind}>
                  <figcaption className="mb-1 text-[13px] font-semibold text-muted">{label}</figcaption>
                  <a href={reportPhotoUrl(report.id, kind)} target="_blank">
                    {/* eslint-disable-next-line @next/next/no-img-element -- lewat pemeriksaan akses, tidak boleh disimpan pengoptimal gambar */}
                    <img src={reportPhotoUrl(report.id, kind)} alt={label} className="w-full rounded-lg border border-line" />
                  </a>
                </figure>
              ))}
            </div>
          </Card>
        </div>
      </PageBody>
    </>
  );
}
