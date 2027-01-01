/** Scan palsu yang mengikuti jam masuk di data live contoh. */
import { type AttendanceCorrection, type AttendanceDevice, type AttendancePin, type Scan } from "@/domain/attendance";
import { DAY, shiftDate } from "@/domain/calendar";
import { type DayColor, weekOf, type Schedule } from "@/domain/schedule";
import { totalDuration } from "@/domain/session";
import type { Staff } from "@/domain/staff";
import type { Host, LiveSession } from "@/domain/types";

export interface DemoAttendance {
  devices: AttendanceDevice[];
  pins: AttendancePin[];
  scans: Scan[];
  corrections: AttendanceCorrection[];
  schedules: Schedule[];
  dayColors: { date: string; color: DayColor }[];
}

interface SeedInput {
  hosts: Host[];
  staff: Staff[];
  sessions: LiveSession[];
  schedules: number[];
  today: string;
}

const STAFF_START = 540;

/** `minutes` boleh minus atau lewat 24 jam. */
function timeAt(date: string, minutes: number): string {
  const inDay = ((minutes % DAY) + DAY) % DAY;
  const clock = `${String(Math.floor(inDay / 60)).padStart(2, "0")}:${String(inDay % 60).padStart(2, "0")}`;
  return `${shiftDate(date, Math.floor(minutes / DAY))} ${clock}`;
}

export function buildAttendanceSeed(id: string, { hosts, staff, sessions, schedules, today }: SeedInput): DemoAttendance {
  const pins: AttendancePin[] = [
    ...hosts.map((h, i) => ({ kind: "host" as const, personId: h.id, pin: String(i + 1), scheduleMin: null })),
    ...staff.map((s, i) => ({ kind: "staff" as const, personId: s.id, pin: String(101 + i), scheduleMin: STAFF_START })),
  ];
  const pinOf = new Map(pins.map((p) => [p.personId, p.pin]));
  const scans: Scan[] = [];
  const add = (pin: string | undefined, date: string, start: number, end: number | null) => {
    if (!pin) return;
    scans.push({ pin, at: timeAt(date, start) });
    if (end !== null) scans.push({ pin, at: timeAt(date, end) });
  };

  sessions.forEach((session, i) => {
    if (session.checkInMin === null) return;
    const schedule = session.scheduleMin ?? session.checkInMin;
    // Jam masuk disimpan tanpa tanggal, jadi selisihnya dihitung dari jadwal.
    const late = ((session.checkInMin - schedule + DAY * 1.5) % DAY) - DAY / 2;
    const start = schedule + late;
    add(pinOf.get(session.hostId), session.date, start, i % 29 === 0 ? null : start + totalDuration(session) + 20);
  });
  for (const date of new Set(sessions.map((s) => s.date))) {
    const day = Number(date.slice(8));
    staff.forEach((person, i) => {
      if ((day + i) % 7 !== 0) add(pinOf.get(person.id), date, STAFF_START - 8 + ((day * 5 + i * 3) % 20), 1025 + ((day + i) % 15));
    });
  }
  // Hari ini baru sebagian yang datang, dan satu PIN belum diketahui orangnya.
  hosts.slice(0, 4).forEach((host, i) => add(pinOf.get(host.id), today, (schedules[i] ?? 480) + i * 4 - 3, null));
  add("77", today, 500, null);

  // Minggu depan sengaja kosong, supaya "Salin minggu lalu" bisa dicoba. Libur hanya di hari yang belum lewat.
  const week = [...weekOf(shiftDate(today, -7)), ...weekOf(today)];
  const people = [
    ...hosts.map((h, i) => ({ kind: "host" as const, personId: h.id, start: schedules[i] ?? 480, dayOff: i % 2 === 0 ? 5 : 6, mark: null })),
    ...staff.map((s, i) => ({ kind: "staff" as const, personId: s.id, start: STAFF_START, dayOff: 6, mark: ([null, "SAKIT", "CUTI"] as const)[i] ?? null })),
  ];
  // Karyawan yang tidak scan di seed: sebagian sudah ada keterangannya, sebagian belum.
  const isAbsent = (personId: string, date: string) => date < today && (Number(date.slice(8)) + staff.findIndex((s) => s.id === personId)) % 7 === 0;
  const plans = people.flatMap(({ start, dayOff, mark, ...ref }) =>
    week.map((date, day): Schedule => ({ ...ref, date, plan: date > today && day % 7 === dayOff ? null : { startMin: start, endMin: null }, mark: isAbsent(ref.personId, date) ? mark : null })),
  );

  return {
    devices: [
      { id: `${id}-m1`, code: "M01", name: "Mesin pintu depan", cloudId: "CONTOH123", webhookKey: `${id}-kunci-contoh`, status: "AKTIF", lastSeenAt: null },
    ],
    pins,
    scans,
    corrections: [],
    schedules: plans,
    dayColors: [],
  };
}
