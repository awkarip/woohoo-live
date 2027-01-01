/** Isian awal Input Live dari jadwal dan status di Absensi. Orang tetap memeriksa dan menyimpannya. */
import { formatLabel, formatMinutes } from "@/lib/format";
import type { DayMark } from "./attendance";
import type { Schedule } from "./schedule";
import { EMPTY_DRAFT, type SessionDraft } from "./session-draft";
import type { SessionStatus } from "./types";

/** Input Live tidak punya cuti dan public holiday. Keduanya menjadi libur supaya tidak kena denda, dengan keterangan. */
export const STATUS_OF: Record<DayMark, SessionStatus> = {
  IZIN: "IZIN",
  SAKIT: "SAKIT",
  "TANPA KETERANGAN": "TANPA KETERANGAN",
  CUTI: "LIBUR",
  "PUBLIC HOLIDAY": "LIBUR",
};

export type Planned = Pick<Schedule, "plan" | "mark">;

interface PrefillSource {
  /** Jadwal tanggal itu. undefined kalau belum dijadwalkan. */
  planned: Planned | undefined;
  /** Ada scan atau koreksi, jadi orangnya hadir apa pun statusnya. */
  isPresent: boolean;
  checkInMin: number | null;
  /** Dari sesi terakhir. */
  lastScheduleMin: number | null;
  accountId: string;
}

export interface Prefill {
  draft: SessionDraft;
  scheduleMin: number | null;
  /** Menurut Absensi tidak live, jadi tidak perlu ditagih. */
  isAbsent: boolean;
}

/** Hari libur menghasilkan null, supaya yang tetap masuk tidak dihitung telat. */
function scheduleFrom(planned: Planned | undefined, lastScheduleMin: number | null): number | null {
  if (planned?.plan) return planned.plan.startMin;
  return planned && !planned.mark ? null : lastScheduleMin;
}

export function prefillSession({ planned, isPresent, checkInMin, lastScheduleMin, accountId }: PrefillSource): Prefill {
  const scheduleMin = scheduleFrom(planned, lastScheduleMin);
  const mark = planned?.mark ?? null;
  const isAbsent = !isPresent && planned !== undefined && (mark !== null || planned.plan === null);
  const status = !isAbsent ? "" : mark ? STATUS_OF[mark] : "LIBUR";
  const time = (minutes: number | null) => (minutes === null ? "" : formatMinutes(minutes));
  return {
    scheduleMin,
    isAbsent,
    draft: {
      ...EMPTY_DRAFT,
      status,
      account1: accountId,
      schedule: time(scheduleMin),
      checkIn: isAbsent ? "" : time(checkInMin),
      note: isAbsent && (mark === "CUTI" || mark === "PUBLIC HOLIDAY") ? formatLabel(mark) : "",
    },
  };
}
