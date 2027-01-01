/** Membandingkan sesi yang sudah disimpan dengan Absensi, karena denda di gaji memakai yang tersimpan. */
import { formatLabel, formatMinutes } from "@/lib/format";
import { reliableCheckIn, type AttendanceRow } from "./attendance";
import { totalCoins, totalDuration, totalUsd } from "./session";
import { STATUS_OF, type Planned } from "./session-prefill";
import type { LiveSession } from "./types";

export interface SyncChange {
  label: "Status" | "Jadwal" | "Jam masuk";
  saved: string;
  attendance: string;
}

type Synced = Pick<LiveSession, "status" | "scheduleMin" | "checkInMin" | "note">;

export interface SessionSync {
  changes: SyncChange[];
  /** Isi sesi setelah disamakan. null kalau harus diubah orang, karena hasil live-nya ikut terpengaruh. */
  next: Synced | null;
}

interface SyncSource {
  session: LiveSession;
  planned: Planned | undefined;
  /** Scan atau koreksi hari itu. undefined kalau tidak ada, dan itu bukan berarti tidak masuk. */
  row: AttendanceRow | undefined;
}

const time = (minutes: number | null, empty: string) => (minutes === null ? empty : formatMinutes(minutes));

/** null kalau sudah sama, atau Absensi tidak punya keterangan untuk dibandingkan. */
export function compareWithAttendance({ session, planned, row }: SyncSource): SessionSync | null {
  const { status, scheduleMin, checkInMin, note } = session;
  const savedStatus = status ? formatLabel(status) : "kosong";

  if (row && status !== "HADIR") {
    // Durasi dan koinnya belum ada, jadi tidak bisa diisi dari Absensi saja.
    return { changes: [{ label: "Status", saved: savedStatus, attendance: `Hadir, masuk ${formatMinutes(row.inMin)}` }], next: null };
  }
  const mark = planned?.mark;
  if (!row && mark) {
    const expected = STATUS_OF[mark];
    if (expected === status) return null;
    const hasResult = totalCoins(session) > 0 || totalUsd(session) > 0 || totalDuration(session) > 0;
    const reason = formatLabel(mark);
    return {
      changes: [{ label: "Status", saved: savedStatus, attendance: reason }],
      next: hasResult ? null : { status: expected, scheduleMin, checkInMin: null, note: note || (expected === "LIBUR" ? reason : "") },
    };
  }
  if (status !== "HADIR") return null;

  const changes: SyncChange[] = [];
  const next: Synced = { status, scheduleMin, checkInMin, note };
  // Status tanpa jadwal tidak memberi tahu jam berapa seharusnya masuk.
  if (planned && (planned.plan || !planned.mark)) {
    const expected = planned.plan?.startMin ?? null;
    if (expected !== scheduleMin) {
      changes.push({ label: "Jadwal", saved: time(scheduleMin, "kosong"), attendance: time(expected, "libur") });
      next.scheduleMin = expected;
    }
  }
  const checkIn = row ? reliableCheckIn(row) : null;
  if (checkIn !== null && checkIn !== checkInMin) {
    changes.push({ label: "Jam masuk", saved: time(checkInMin, "kosong"), attendance: formatMinutes(checkIn) });
    next.checkInMin = checkIn;
  }
  return changes.length > 0 ? { changes, next } : null;
}

/** Yang dilihat orang sebelum menekan Samakan, supaya server tidak menyimpan angka lain yang baru saja berubah. */
export const syncKey = ({ changes }: SessionSync): string => changes.map((c) => `${c.label}:${c.saved}>${c.attendance}`).join("|");
