import { loadAttendance } from "@/data/load-attendance";
import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { minutesInJakarta } from "@/domain/calendar";
import { totalCoins } from "@/domain/session";
import { buildToday } from "@/domain/today";

/** Keadaan hari ini. Tidak mengikuti periode yang dipilih. */
export async function loadToday(viewer: Viewer, today: string) {
  const [{ people, rows }, sessions] = await Promise.all([loadAttendance(viewer, today, today), queries.listSessionsByDate(viewer, today)]);
  return {
    date: today,
    board: buildToday(people, rows, today, minutesInJakarta()),
    /** false berarti mesin absensinya belum dipakai, jadi belum scan bukan berarti belum datang. */
    usesMachine: people.some((p) => p.pin !== null),
    coins: sessions.reduce((sum, s) => sum + totalCoins(s), 0),
    liveCount: sessions.filter((s) => totalCoins(s) > 0).length,
  };
}

export type TodayData = Awaited<ReturnType<typeof loadToday>>;
