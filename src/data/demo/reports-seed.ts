import type { LiveReport } from "@/domain/live-report";
import type { Photo } from "../report-source";

export interface DemoReports {
  items: LiveReport[];
  /** Kuncinya ID laporan dan jenis foto. */
  photos: Map<string, Photo>;
}

/** Kotak abu-abu, pengganti SS untuk laporan contoh. */
export const SAMPLE_PHOTO: Photo = new Uint8Array(Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDACgcHiMeGSgjISMtKygwPGRBPDc3PHtYXUlkkYCZlo+AjIqgtObDoKrarYqMyP/L2u71////m8H////6/+b9//j/2wBDASstLTw1PHZBQXb4pYyl+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj/wAARCAFAALQDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAH/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCoAoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/9k=", "base64"));

export function buildReportSeed(id: string, today: string): DemoReports {
  const report = (n: number, changes: Partial<LiveReport>): LiveReport => ({
    id: `${id}-lr${n}`, hostId: `${id}-h${n}`, accountId: `${id}-a${n}`, date: today, startMin: 430, durationMin: 245, peakViewers: 175,
    diamonds: 3420, usd: 13.67, rewardPct: 40, newFollowers: 25, violation: "", note: "", status: "pending", reviewNote: "", sessionId: null, ...changes,
  });
  return {
    items: [
      report(1, { startMin: 365, durationMin: 180, diamonds: 2150, usd: 8.6, status: "rejected", reviewNote: "SS Rewards bagian bawah buram. Kirim ulang." }),
      report(2, {}),
      report(3, { startMin: 428, durationMin: 300, diamonds: 5100, usd: 15.3, rewardPct: 30, violation: "Live dipotong karena musik berhak cipta" }),
    ],
    photos: new Map(),
  };
}
