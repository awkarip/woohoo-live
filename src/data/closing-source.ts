import type { Closing } from "@/domain/closing";
import type { SessionReview } from "@/domain/types";
import type { SaveResult } from "./source";
import type { Viewer } from "./viewer";

export interface ClosingSource {
  /** Bulan yang sudah ditutup, terbaru di atas. Kosong untuk manager. */
  listClosings(viewer: Viewer): Promise<Closing[]>;
  /** Boleh dibaca manager, supaya tahu bulannya terkunci. */
  isMonthClosed(viewer: Viewer, month: string): Promise<boolean>;
  closeMonth(viewer: Viewer, month: string): Promise<SaveResult>;
  reopenMonth(viewer: Viewer, month: string): Promise<SaveResult>;
  /** Hanya owner. Hasilnya hilang sendiri kalau sesinya diubah. */
  reviewSessions(viewer: Viewer, sessionIds: string[], review: SessionReview): Promise<SaveResult>;
}
