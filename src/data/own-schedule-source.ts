import type { Schedule } from "@/domain/schedule";
import type { HostViewer } from "./host-viewer";
import type { Viewer } from "./viewer";

export type OwnDay = Pick<Schedule, "date" | "plan" | "mark">;

/** Jadwal milik orang yang login. Tanpa pilihan orang, supaya tidak bisa dipakai melihat jadwal orang lain. */
export interface OwnScheduleSource {
  listHostSchedule(host: HostViewer, from: string, to: string): Promise<OwnDay[]>;
  /** null kalau akunnya belum disambungkan ke data karyawan. */
  listStaffSchedule(viewer: Viewer, from: string, to: string): Promise<OwnDay[] | null>;
}
