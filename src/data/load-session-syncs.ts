import { monthOf } from "@/domain/calendar";
import { compareWithAttendance, type SessionSync } from "@/domain/session-sync";
import type { LiveSession } from "@/domain/types";
import { loadAttendance } from "./load-attendance";
import * as queries from "./queries";
import type { Viewer } from "./viewer";

/** Sesi tersimpan yang berbeda dari Absensi. `from` dan `to` harus di bulan yang sama. */
export async function loadSessionSyncs(viewer: Viewer, from: string, to: string): Promise<{ session: LiveSession; sync: SessionSync }[]> {
  const [sessions, schedules, { rows }] = await Promise.all([
    queries.listSessionsByMonth(viewer, monthOf(from)),
    queries.listSchedules(viewer, from, to),
    loadAttendance(viewer, from, to),
  ]);
  const key = (personId: string, date: string) => `${personId} ${date}`;
  const plannedOf = new Map(schedules.map((s) => [key(s.personId, s.date), s]));
  const rowOf = new Map(rows.map((r) => [key(r.personId, r.date), r]));
  return sessions
    .filter((s) => s.date >= from && s.date <= to)
    .flatMap((session) => {
      const at = key(session.hostId, session.date);
      const sync = compareWithAttendance({ session, planned: plannedOf.get(at), row: rowOf.get(at) });
      return sync ? [{ session, sync }] : [];
    });
}
