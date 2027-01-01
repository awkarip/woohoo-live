import type { LiveReport, PhotoKind, ReportInput } from "@/domain/live-report";
import type { SessionInput } from "@/domain/session-draft";
import type { HostViewer } from "./host-viewer";
import type { SaveResult } from "./source";
import type { Viewer } from "./viewer";

export type Photo = Uint8Array<ArrayBuffer>;

export interface HostAccount {
  id: string;
  username: string;
  /** Akun di data live terakhirnya. */
  isLast: boolean;
}

export type ReportReview =
  | { result: "rejected"; note: string }
  /** `session` null kalau Input Live tidak diubah. `applied` untuk menolak dua persetujuan yang bersamaan. */
  | { result: "approved"; sessionId: string | null; session: SessionInput | null; applied: number };

/** Laporan setelah live. Yang menerima HostViewer hanya memberi data milik host itu. */
export interface ReportSource {
  listHostAccounts(host: HostViewer): Promise<HostAccount[]>;
  /** Terbaru di atas. */
  listOwnReports(host: HostViewer, since: string): Promise<LiveReport[]>;
  /** `id` hanya untuk laporan yang ditolak. Foto yang kosong memakai foto lama. */
  submitReport(host: HostViewer, id: string | null, input: ReportInput, photos: Partial<Record<PhotoKind, Photo>>): Promise<SaveResult>;
  listPendingReports(viewer: Viewer): Promise<LiveReport[]>;
  listReports(viewer: Viewer, from: string, to: string): Promise<LiveReport[]>;
  getReport(viewer: Viewer, id: string): Promise<LiveReport | null>;
  getReportPhoto(viewer: Viewer, id: string, kind: PhotoKind): Promise<Photo | null>;
  reviewReport(viewer: Viewer, id: string, review: ReportReview): Promise<SaveResult>;
}
