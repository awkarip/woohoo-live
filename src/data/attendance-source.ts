import type { AttendanceCorrection, AttendanceDevice, AttendancePin, CorrectionInput, DeviceInput, PersonRef, Scan } from "@/domain/attendance";
import type { DayColor, Schedule, ScheduleChange } from "@/domain/schedule";
import type { SaveResult } from "./source";
import type { Viewer } from "./viewer";

/** Manager hanya mendapat absensi host. */
export interface AttendanceSource {
  /** Selalu kosong untuk manager, karena ada kunci webhook di dalamnya. */
  listDevices(viewer: Viewer): Promise<AttendanceDevice[]>;
  /** `webhookKey` diisi kalau alamat webhook diganti. */
  saveDevice(viewer: Viewer, id: string | null, input: DeviceInput, webhookKey: string | null): Promise<SaveResult>;
  listPins(viewer: Viewer): Promise<AttendancePin[]>;
  /** `person` null berarti PIN dilepas. */
  savePin(viewer: Viewer, pin: string, person: PersonRef | null, scheduleMin: number | null): Promise<SaveResult>;
  /** Dari awal `from` sampai akhir `to`, termasuk PIN yang belum dikenal kalau yang membuka owner. */
  listScans(viewer: Viewer, from: string, to: string): Promise<Scan[]>;
  /** Scan yang sudah ada dilewati. */
  addScans(viewer: Viewer, scans: Scan[], source: "api" | "import"): Promise<{ ok: true; added: number } | { ok: false; error: string }>;
  listCorrections(viewer: Viewer, from: string, to: string): Promise<AttendanceCorrection[]>;
  /** `input` null berarti koreksinya dihapus. */
  saveCorrection(viewer: Viewer, person: PersonRef, date: string, input: CorrectionInput | null): Promise<SaveResult>;
  listSchedules(viewer: Viewer, from: string, to: string): Promise<Schedule[]>;
  /** Semua masuk, atau tidak sama sekali. */
  saveSchedules(viewer: Viewer, changes: ScheduleChange[]): Promise<SaveResult>;
  /** Hanya tanggal yang warnanya sudah dipilih. */
  listDayColors(viewer: Viewer, from: string, to: string): Promise<{ date: string; color: DayColor }[]>;
  /** `color` null mengembalikannya ke abu-abu. */
  saveDayColors(viewer: Viewer, dates: string[], color: DayColor | null): Promise<SaveResult>;
  /** Jumlah scan baru, atau null kalau kunci atau mesinnya tidak dikenal. */
  receiveScans(key: string, cloudId: string, scans: Scan[]): Promise<number | null>;
}
