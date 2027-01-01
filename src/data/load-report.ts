import { reliableCheckIn } from "@/domain/attendance";
import { shiftDate } from "@/domain/calendar";
import { findOverlaps, reportEffect, type LiveReport } from "@/domain/live-report";
import { prefillSession } from "@/domain/session-prefill";
import { loadAttendance } from "./load-attendance";
import * as queries from "./queries";
import type { Viewer } from "./viewer";

/** Yang dibutuhkan untuk memeriksa laporan. Dipakai halaman dan Server Action, supaya hasilnya pasti sama. */
export async function loadReportReview(viewer: Viewer, report: LiveReport) {
  const { date, hostId } = report;
  const [sessions, nearby, attendance, schedules, lastSessions] = await Promise.all([
    queries.listSessionsByDate(viewer, date),
    queries.listReports(viewer, shiftDate(date, -1), shiftDate(date, 1)),
    loadAttendance(viewer, date, date),
    queries.listSchedules(viewer, date, date),
    queries.getLastSessionByHost(viewer, date),
  ]);
  const session = sessions.find((s) => s.hostId === hostId);
  const applied = nearby.filter((r) => r.hostId === hostId && r.date === date && r.sessionId !== null).length;
  const row = attendance.rows.find((r) => r.kind === "host" && r.personId === hostId);
  const { draft } = prefillSession({
    planned: schedules.find((s) => s.kind === "host" && s.personId === hostId),
    isPresent: true,
    checkInMin: row ? reliableCheckIn(row) : null,
    lastScheduleMin: lastSessions.get(hostId)?.scheduleMin ?? null,
    accountId: "",
  });
  return { session, applied, effect: reportEffect(session, applied), overlaps: findOverlaps(report, nearby), schedule: draft.schedule, checkIn: draft.checkIn };
}
