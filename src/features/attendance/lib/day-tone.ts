/** Warna kepala kolom hari. Dipakai di layar dan di gambar JPG, supaya keduanya selalu sama. */
import type { DayColor } from "@/domain/schedule";

export interface DayTone {
  fill: string;
  ink: string;
}

/** Sama dengan kepala kolom Posisi dan Nama. */
export const DEFAULT_DAY_TONE: DayTone = { fill: "#5d5d66", ink: "#ffffff" };
const TONES: Record<DayColor, DayTone> = {
  HITAM: { fill: "#16161d", ink: "#ffffff" },
  MERAH: { fill: "#c8203c", ink: "#ffffff" },
  ORANYE: { fill: "#b45309", ink: "#ffffff" },
  KUNING: { fill: "#ffd54a", ink: "#16161d" },
  HIJAU: { fill: "#15803d", ink: "#ffffff" },
  BIRU: { fill: "#1d4ed8", ink: "#ffffff" },
  UNGU: { fill: "#7e22ce", ink: "#ffffff" },
};

export const dayToneOf = (color: DayColor | null): DayTone => (color ? TONES[color] : DEFAULT_DAY_TONE);
