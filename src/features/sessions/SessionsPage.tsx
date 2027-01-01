import { Suspense } from "react";
import { Card } from "@/components/Card";
import { ClosedMonthNotice } from "@/components/ClosedMonthNotice";
import { DateParamInput } from "@/components/DateParamInput";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { loadAttendance } from "@/data/load-attendance";
import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { reliableCheckIn } from "@/domain/attendance";
import { minutesInJakarta, monthOf, todayInJakarta } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import { reportBoard } from "@/domain/report-board";
import { prefillSession } from "@/domain/session-prefill";
import { compareWithAttendance } from "@/domain/session-sync";
import { formatDate } from "@/lib/format";
import { readDate, type RawParams } from "@/lib/search-params";
import type { AccountOption } from "./components/EditSession";
import { ApproveAll } from "./components/ApproveAll";
import { OtherDates } from "./components/OtherDates";
import { ManualEntry } from "./components/ManualEntry";
import { ReportBoardCard } from "./components/ReportBoardCard";
import { SavedSessions } from "./components/SavedSessions";
import { SessionForm } from "./components/SessionForm";
import type { PendingHost } from "./hooks/useSessionDrafts";

export async function SessionsPage({ params }: { params: RawParams }) {
  const today = todayInJakarta();
  const date = readDate(params, today);
  const viewer = await requireAccess("live");
  const [sessions, hosts, accountList, lastSessions, isClosed, attendance, schedules, reports, dayReports] = await Promise.all([
    queries.listSessionsByDate(viewer, date),
    queries.listHosts(viewer),
    queries.listAccounts(viewer),
    queries.getLastSessionByHost(viewer, date),
    queries.isMonthClosed(viewer, monthOf(date)),
    loadAttendance(viewer, date, date),
    queries.listSchedules(viewer, date, date),
    queries.listPendingReports(viewer),
    queries.listReports(viewer, date, date),
  ]);
  const canReview = canSeeFinance(viewer.role) && !isClosed;
  const accounts: AccountOption[] = accountList.map(({ id, username, status }) => ({ id, username, isActive: status !== "NONAKTIF" }));
  const usable = new Set(accounts.filter((a) => a.isActive).map((a) => a.id));

  const plannedOf = new Map(schedules.flatMap((s) => (s.kind === "host" ? [[s.personId, s] as const] : [])));
  const rowOf = new Map(attendance.rows.map((r) => [r.personId, r]));
  const syncs = new Map(
    sessions.flatMap((session) => {
      const sync = compareWithAttendance({ session, planned: plannedOf.get(session.hostId), row: rowOf.get(session.hostId) });
      return sync ? [[session.id, sync] as const] : [];
    }),
  );
  const missed = new Set(attendance.absences.filter((a) => a.status === "TIDAK MASUK").map((a) => a.personId));
  const reported = new Set(reports.filter((r) => r.date === date).map((r) => r.hostId));
  const hostNames = new Map(hosts.map((h) => [h.id, h.name]));
  const recorded = new Set(sessions.map((s) => s.hostId));
  const pending = hosts
    .filter((h) => h.status === "AKTIF" && !recorded.has(h.id))
    .map(({ id, name }): PendingHost => {
      const last = lastSessions.get(id);
      const row = rowOf.get(id);
      const { draft, scheduleMin, isAbsent } = prefillSession({
        planned: plannedOf.get(id),
        isPresent: row !== undefined,
        checkInMin: row ? reliableCheckIn(row) : null,
        lastScheduleMin: last?.scheduleMin ?? null,
        accountId: last && usable.has(last.accountId) ? last.accountId : "",
      });
      return { id, name, scheduleMin, isAbsent, hint: reported.has(id) ? "Cek laporan" : missed.has(id) ? "Tidak ada scan" : null, initial: draft };
    });

  const board = reportBoard({ date, today, nowMin: minutesInJakarta(), pending: reports, ofDate: dayReports, waiting: pending });
  const reportOf = new Map(dayReports.flatMap((r) => (r.sessionId ? [[r.sessionId, r.id] as const] : [])));
  const absentCount = pending.filter((h) => h.isAbsent).length;

  return (
    <>
      <PageHeader title="Input Live">
        <DateParamInput kind="date" value={date} />
      </PageHeader>
      <PageBody>
        <ReportBoardCard date={date} board={board} hosts={pending} hostNames={hostNames} usernames={new Map(accounts.map((a) => [a.id, a.username]))} canFill={!isClosed} />
        {!isClosed && (
          <Suspense>
            <OtherDates viewer={viewer} date={date} />
          </Suspense>
        )}
        {sessions.length > 0 && (
          <Card
            title={`Sudah masuk (${sessions.length})`}
            subtitle="Data yang diubah harus diperiksa owner lagi."
            action={canReview && <ApproveAll date={date} sessions={sessions} />}
          >
            <SavedSessions
              sessions={sessions}
              hostNames={hostNames}
              accounts={accounts}
              syncs={syncs}
              reportOf={reportOf}
              canEdit={!isClosed}
              canReview={canReview}
            />
          </Card>
        )}
        {isClosed ? (
          <ClosedMonthNotice month={monthOf(date)} />
        ) : (
          <ManualEntry key={date} note={absentCount > 0 ? `Untuk yang tidak bisa lapor. ${absentCount} host tidak live menurut Absensi, simpan dari sini.` : "Untuk host yang tidak bisa lapor, izin, sakit, atau libur."}>
            <SessionForm
              date={date}
              hosts={pending}
              accounts={accounts}
              emptyMessage={hosts.length > 0 ? `Semua host aktif sudah tercatat untuk ${formatDate(date)}.` : "Belum ada host."}
            />
          </ManualEntry>
        )}
      </PageBody>
    </>
  );
}
