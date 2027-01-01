import { buildAttendance, findAbsences, type AttendancePerson, type ShiftPlan } from "@/domain/attendance";
import { monthOf, shiftDate, todayInJakarta } from "@/domain/calendar";
import { divisionLabel, HOST_DIVISION } from "@/domain/staff";
import * as queries from "./queries";
import type { Viewer } from "./viewer";

/** Absensi dari `from` sampai `to`, yang harus di bulan yang sama. Orang nonaktif ikut kalau ada absensinya. */
export async function loadAttendance(viewer: Viewer, from: string, to: string) {
  const [hosts, staff, pins, scans, corrections, sessions, lastSessions, plans] = await Promise.all([
    queries.listHosts(viewer),
    queries.listStaff(viewer),
    queries.listPins(viewer),
    // Shift malam bisa mulai sehari sebelumnya atau pulang sehari sesudahnya.
    queries.listScans(viewer, shiftDate(from, -2), shiftDate(to, 2)),
    queries.listCorrections(viewer, from, to),
    queries.listSessionsByMonth(viewer, monthOf(from)),
    queries.getLastSessionByHost(viewer, from),
    queries.listSchedules(viewer, shiftDate(from, -1), shiftDate(to, 1)),
  ]);

  const pinOf = new Map(pins.map((p) => [`${p.kind}:${p.personId}`, p]));
  const plansOf = (personId: string) => plans.flatMap((p) => (p.personId === personId && (p.plan || !p.mark) ? [[p.date, p.plan] as const] : []));
  const marksOf = (personId: string) => plans.flatMap((p) => (p.personId === personId && p.mark ? [[p.date, p.mark] as const] : []));
  const hostPeople = hosts.map((host): AttendancePerson => {
    const pin = pinOf.get(`host:${host.id}`);
    const past = sessions.flatMap((s) => (s.hostId === host.id && s.scheduleMin !== null ? [[s.date, s.scheduleMin] as const] : []));
    const latest = past.toSorted(([a], [b]) => a.localeCompare(b)).at(-1)?.[1];
    // Jadwal mingguan menang dari jadwal yang diketik di Input Live.
    const schedules = new Map<string, ShiftPlan | null>([...past.map(([date, startMin]) => [date, { startMin, endMin: null }] as const), ...plansOf(host.id)]);
    const typed = sessions.flatMap((s) => (s.hostId === host.id && s.status ? [[s.date, s.status] as const] : []));
    const statuses: AttendancePerson["statuses"] = new Map([...typed, ...marksOf(host.id)]);
    const scheduleMin = pin?.scheduleMin ?? lastSessions.get(host.id)?.scheduleMin ?? latest ?? null;
    return { kind: "host", personId: host.id, name: host.name, division: HOST_DIVISION, pin: pin?.pin ?? null, scheduleMin, schedules, statuses };
  });
  const staffPeople = staff.map((person): AttendancePerson => {
    const pin = pinOf.get(`staff:${person.id}`);
    const schedules = new Map(plansOf(person.id));
    return { kind: "staff", personId: person.id, name: person.name, division: divisionLabel(person.division), pin: pin?.pin ?? null, scheduleMin: pin?.scheduleMin ?? null, schedules, statuses: new Map(marksOf(person.id)) };
  });
  const allPeople = [...hostPeople, ...staffPeople];
  const today = todayInJakarta();
  const rows = buildAttendance({ people: allPeople, scans, corrections, from, to, today });
  const absences = findAbsences({ people: allPeople, rows, scans, from, to, today });

  const recorded = new Set([...rows, ...absences].map((r) => r.personId));
  const active = new Set([...hosts, ...staff].filter((p) => p.status === "AKTIF").map((p) => p.id));
  return {
    people: allPeople.filter((p) => active.has(p.personId) || recorded.has(p.personId)),
    rows,
    absences,
  };
}
