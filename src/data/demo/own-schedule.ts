/** Jadwal milik sendiri di mode contoh. */
import { todayInJakarta } from "@/domain/calendar";
import type { OwnDay, OwnScheduleSource } from "../own-schedule-source";
import { demoAgencies, type DemoAgency } from "./seed";
import { agencyOf } from "./store";

const daysOf = (agency: DemoAgency | undefined, kind: "host" | "staff", personId: string, from: string, to: string): OwnDay[] =>
  (agency?.attendance.schedules ?? [])
    .filter((s) => s.kind === kind && s.personId === personId && s.date >= from && s.date <= to)
    .map(({ date, plan, mark }) => ({ date, plan, mark }));

export const demoOwnSchedule: OwnScheduleSource = {
  async listHostSchedule(host, from, to) {
    return daysOf(demoAgencies(todayInJakarta()).find((a) => a.id === host.agencyId), "host", host.hostId, from, to);
  },
  async listStaffSchedule(viewer, from, to) {
    const agency = agencyOf(viewer);
    const staffId = agency.logins.find((l) => l.id === viewer.userId)?.staffId;
    return staffId ? daysOf(agency, "staff", staffId, from, to) : null;
  },
};
