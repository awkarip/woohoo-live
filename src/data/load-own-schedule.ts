import { shiftDate, todayInJakarta } from "@/domain/calendar";
import { weekOf } from "@/domain/schedule";
import type { OwnDay } from "./own-schedule-source";

/** Jadwal hari ini, besok, dan minggu yang dibuka. null kalau akunnya belum disambungkan. */
export async function loadOwnSchedule(date: string, read: (from: string, to: string) => Promise<OwnDay[] | null>) {
  const today = todayInJakarta();
  const week = weekOf(date);
  const [near, opened] = await Promise.all([read(today, shiftDate(today, 1)), read(week[0] ?? date, week.at(-1) ?? date)]);
  if (!near || !opened) return null;
  return { today, week, days: [...new Map([...near, ...opened].map((d) => [d.date, d])).values()] };
}
