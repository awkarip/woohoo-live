import type { LiveSession, SessionAccount } from "./types";
import { isDate } from "./calendar";

const DAY = 1440;
const MAX_COINS = 1e8;
const MAX_USD = 1e6;

const sum = (session: LiveSession, pick: (account: SessionAccount) => number): number =>
  session.accounts.reduce((total, account) => total + pick(account), 0);

export const totalCoins = (session: LiveSession): number => sum(session, (a) => a.coins);
export const totalUsd = (session: LiveSession): number => sum(session, (a) => a.usd);
export const totalDuration = (session: LiveSession): number => sum(session, (a) => a.durationMin ?? 0);

/**
 * Menit terlambat, dihitung dalam putaran 24 jam supaya jadwal malam tetap benar.
 * Selisih 12 jam atau lebih berarti datang lebih awal, jadi 0.
 */
export function latenessMinutes(session: Pick<LiveSession, "scheduleMin" | "checkInMin">): number {
  if (session.scheduleMin === null || session.checkInMin === null) return 0;
  const difference = (((session.checkInMin - session.scheduleMin) % DAY) + DAY) % DAY;
  return difference < DAY / 2 ? difference : 0;
}

/** Alasan sebuah sesi perlu dilengkapi, atau null kalau sudah lengkap. */
export function incompleteReason(session: LiveSession): string | null {
  const coins = totalCoins(session);
  if (!session.status) return "Status kosong";
  if (session.status === "HADIR" && session.checkInMin === null) return "Jam masuk kosong";
  if (session.status === "HADIR" && !totalDuration(session)) return "Durasi kosong";
  if (session.status !== "HADIR" && coins) return "Tidak hadir, tapi ada koin";
  if (coins && !session.accounts.some((a) => a.slot === 1 && a.accountId)) return "Akun kosong";
  return null;
}

/**
 * Memeriksa input baru atau perubahan. Hasilnya daftar masalah, kosong kalau lolos.
 * Jangan dipakai untuk impor: data lama memang ada yang tidak lengkap.
 */
export function validateSession(session: LiveSession): string[] {
  const errors: string[] = [];
  if (!isDate(session.date)) errors.push("tanggal tidak valid");
  if (!session.hostId) errors.push("pilih host");
  if (!session.status) return [...errors, "pilih status"];
  if (session.scheduleMin !== null && !isMinute(session.scheduleMin, DAY - 1)) errors.push("jadwal tidak valid");

  if (session.status !== "HADIR") {
    const hasResult = session.accounts.some((a) => a.coins || a.usd || a.durationMin);
    if (hasResult || session.checkInMin !== null) {
      errors.push("host tidak hadir tidak boleh punya jam masuk, durasi, koin, atau USD");
    }
    return errors;
  }

  if (session.checkInMin === null) errors.push("isi jam masuk");
  else if (!isMinute(session.checkInMin, DAY - 1)) errors.push("jam masuk tidak valid");

  const first = session.accounts.find((a) => a.slot === 1);
  const second = session.accounts.find((a) => a.slot === 2);
  if (first) errors.push(...accountErrors(first, "akun"));
  else errors.push("pilih akun");
  if (second) errors.push(...accountErrors(second, "akun 2"));
  if (first?.accountId && first.accountId === second?.accountId) errors.push("akun 1 dan akun 2 tidak boleh sama");
  return errors;
}

function accountErrors(account: SessionAccount, label: string): string[] {
  const errors: string[] = [];
  if (!account.accountId) errors.push(`pilih ${label}`);
  if (!account.durationMin || !isMinute(account.durationMin, DAY)) errors.push(`isi durasi ${label}`);
  if (!Number.isInteger(account.coins) || account.coins < 0 || account.coins > MAX_COINS) {
    errors.push(`koin ${label} tidak valid`);
  }
  if (!Number.isFinite(account.usd) || account.usd < 0 || account.usd > MAX_USD) errors.push(`USD ${label} tidak valid`);
  return errors;
}

const isMinute = (value: number, max: number): boolean => Number.isInteger(value) && value >= 0 && value <= max;