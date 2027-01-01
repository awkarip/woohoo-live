"use client";

import { useState } from "react";
import { toneOf } from "../lib/cell-tone";
import { dayToneOf } from "../lib/day-tone";
import { drawSchedule, shareOrDownload } from "../lib/draw-schedule";
import type { ScheduleDay, SchedulePerson } from "./ScheduleForm";

interface ScheduleImageButtonProps {
  agencyName: string;
  weekLabel: string;
  /** Sudah urut per divisi. */
  people: SchedulePerson[];
  days: ScheduleDay[];
  textOf: (personId: string, date: string) => string;
  /** Gambarnya harus sama dengan yang tersimpan. */
  hasUnsaved: boolean;
  onResult: (message: string) => void;
}

export function ScheduleImageButton({ agencyName, weekLabel, people, days, textOf, hasUnsaved, onResult }: ScheduleImageButtonProps) {
  const [isDrawing, setIsDrawing] = useState(false);
  const isEmpty = people.every((p) => days.every((d) => !textOf(p.personId, d.date).trim()));

  const create = async () => {
    setIsDrawing(true);
    try {
      const rows = people.map(({ name, division, personId }) => ({
        name,
        division,
        cells: days.map(({ date }) => {
          const text = textOf(personId, date);
          const tone = toneOf(text);
          return { text: tone?.imageText ?? text, tone };
        }),
      }));
      const columns = days.map(({ label, day, color }) => ({ label, day, tone: dayToneOf(color) }));
      const blob = await drawSchedule({ title: "Jadwal kerja", subtitle: `${agencyName} · ${weekLabel}`, days: columns, rows });
      const result = await shareOrDownload(blob, `jadwal-${days[0]?.date}.jpg`);
      if (result === "downloaded") onResult("Jadwal terunduh.");
    } catch (error) {
      console.error(error);
      onResult("Gambar gagal dibuat. Coba lagi.");
    } finally {
      setIsDrawing(false);
    }
  };

  return (
    <button
      type="button"
      onClick={create}
      disabled={isDrawing || hasUnsaved || isEmpty}
      className="min-h-10 cursor-pointer rounded-lg border border-line px-4 font-semibold hover:border-muted disabled:cursor-default disabled:opacity-60"
    >
      {isDrawing ? "Membuat gambar..." : hasUnsaved ? "Simpan dulu untuk JPG" : "Unduh JPG"}
    </button>
  );
}
