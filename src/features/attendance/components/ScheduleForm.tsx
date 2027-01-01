"use client";

import { useRef, useState, useTransition } from "react";
import { Card } from "@/components/Card";
import { BUTTON } from "@/components/styles";
import { Toast, useToast } from "@/components/Toast";
import { UnsavedChanges } from "@/components/UnsavedChanges";
import { saveSchedules } from "@/data/schedule-actions";
import type { PersonRef } from "@/domain/attendance";
import type { Shift } from "@/domain/company";
import { cellKey, parseCell, type DayColor } from "@/domain/schedule";
import { swapIds } from "@/domain/sort";
import { trySave } from "@/lib/try-save";
import { useScheduleDrafts, type Cells } from "../hooks/useScheduleDrafts";
import { groupPeople } from "../lib/group-people";
import { SCHEDULE_SORTS, sortSchedule, type ScheduleSort } from "../lib/sort-schedule";
import { DayHeader } from "./DayHeader";
import { AddPersonDialog } from "./PersonDialogs";
import { ScheduleImageButton } from "./ScheduleImageButton";
import { ScheduleLegend } from "./ScheduleLegend";
import { ScheduleRow, SCHEDULE_GRID } from "./ScheduleRow";
import { ShiftPicker } from "./ShiftPicker";

export interface ScheduleDay {
  date: string;
  label: string;
  day: string;
  isToday: boolean;
  /** null berarti abu-abu. */
  color: DayColor | null;
  /** Bulannya sudah tutup buku. */
  isLocked: boolean;
}
export interface SchedulePerson extends PersonRef {
  name: string;
  /** Ditampilkan di kolom "Posisi". */
  division: string;
  /** false kalau sudah keluar. Hanya tampil di minggu yang sudah lewat. */
  isActive: boolean;
}

interface ScheduleFormProps {
  people: SchedulePerson[];
  days: ScheduleDay[];
  saved: Cells;
  /** Jadwal minggu lalu, dengan tanggal minggu ini. */
  previous: Cells;
  /** Jam yang sering dipakai, dari Pengaturan. */
  shifts: Shift[];
  agencyName: string;
  /** Contoh "28 Des sampai 3 Jan 2027". */
  weekLabel: string;
  canEdit: boolean;
  canAddStaff: boolean;
  today: string;
}

export function ScheduleForm({ people, days, saved, previous, shifts, agencyName, weekLabel, canEdit, canAddStaff, today }: ScheduleFormProps) {
  const { textOf, edit, isChanged, reset } = useScheduleDrafts(saved);
  const [problem, setProblem] = useState("");
  const [toast, showToast] = useToast();
  const [isSaving, startSaving] = useTransition();
  const groups = groupPeople(people);
  const grouped = groups.flat();
  const [sort, setSort] = useState<ScheduleSort>("position");
  // Disimpan sebagai urutan ID, supaya baris tidak loncat saat jamnya sedang diketik.
  const [order, setOrder] = useState<string[] | null>(null);
  const byId = new Map(people.map((p) => [p.personId, p]));
  const sortNow = (by: ScheduleSort) => sortSchedule(by, grouped, days, textOf);
  // Kalau ada yang baru ditambah atau dihapus, urutannya dihitung ulang.
  const isCurrent = order?.length === people.length && order.every((id) => byId.has(id));
  const ordered = order && isCurrent ? order.flatMap((id) => byId.get(id) ?? []) : sortNow(sort);
  const openDays = days.filter((d) => !d.isLocked);
  const cells = people.flatMap(({ kind, personId }) => openDays.map(({ date }) => ({ kind, personId, date, text: textOf(personId, date) })));
  const changed = cells.filter((c) => isChanged(c.personId, c.date));
  const count = changed.length;

  const changeSort = (next: ScheduleSort) => {
    setSort(next);
    setOrder(sortNow(next).map((p) => p.personId));
  };

  /** Jadwal di barisnya tetap, orangnya yang berganti. Yang digantikan pindah ke baris satunya, supaya tidak ada nama dobel. */
  const swap = (from: SchedulePerson, personId: string) => {
    const to = byId.get(personId);
    if (!to || to.personId === from.personId) return;
    edit(openDays.flatMap(({ date }) => [
      { kind: to.kind, personId: to.personId, date, text: textOf(from.personId, date) },
      { kind: from.kind, personId: from.personId, date, text: textOf(to.personId, date) },
    ]));
    setOrder(swapIds(ordered.map((p) => p.personId), from.personId, to.personId));
    showToast(`${from.name} dan ${to.name} bertukar baris. Cek dulu, lalu simpan.`);
  };

  const lastCell = useRef<HTMLInputElement>(null);
  /** Mengisi kotak yang terakhir diklik, lalu pindah ke hari berikutnya supaya seminggu cukup diklik berurutan. */
  const fillShift = (text: string) => {
    const cell = lastCell.current;
    const person = byId.get(cell?.dataset.person ?? "");
    const date = cell?.dataset.date;
    if (!cell?.isConnected || !person || !date) return showToast("Klik kotak jadwalnya dulu, baru pilih jamnya.");
    edit([{ kind: person.kind, personId: person.personId, date, text }]);
    const next = cell.nextElementSibling;
    if (next instanceof HTMLInputElement && !next.disabled) next.focus();
  };

  const copyPrevious = () => {
    const empty = cells.filter((c) => !c.text.trim() && previous[cellKey(c.personId, c.date)]);
    edit(empty.map((c) => ({ ...c, text: previous[cellKey(c.personId, c.date)] ?? "" })));
    showToast(empty.length > 0 ? `${empty.length} kotak terisi. Cek dulu, lalu simpan.` : "Tidak ada kotak kosong yang bisa disalin.");
  };

  const save = () => {
    const wrong = changed.find((c) => !parseCell(c.text).ok);
    if (wrong) {
      const person = people.find((p) => p.personId === wrong.personId);
      setProblem(`${person?.name}: "${wrong.text}" belum benar. Isi jam masuknya saja seperti 9 atau 18:30, atau kode seperti L dan C.`);
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    setProblem("");
    startSaving(async () => {
      const result = await trySave(() => saveSchedules(changed));
      if (!result.ok) return setProblem(result.error);
      reset();
      setOrder(sortNow(sort).map((p) => p.personId));
      showToast(result.message);
    });
  };

  return (
    <>
      <Toast message={toast} />
      {count > 0 && <UnsavedChanges />}
      <Card
        title="Jadwal semua divisi"
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <select aria-label="Urutkan" value={sort} disabled={isSaving} onChange={(event) => changeSort(event.target.value as ScheduleSort)} className="min-h-10 cursor-pointer rounded-lg border border-line bg-card px-3 font-semibold">
              {SCHEDULE_SORTS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {canEdit && <AddPersonDialog canAddStaff={canAddStaff} className={`${BUTTON} border border-line bg-card hover:border-muted`} />}
            {canEdit && (
              <button type="button" onClick={copyPrevious} disabled={isSaving} className={`${BUTTON} border border-line bg-card hover:border-muted`}>
                Salin minggu lalu
              </button>
            )}
            <ScheduleImageButton agencyName={agencyName} weekLabel={weekLabel} people={grouped} days={days} textOf={textOf} hasUnsaved={count > 0} onResult={showToast} />
          </div>
        }
      >
        <ScheduleLegend canEdit={canEdit} />
        {canEdit && <ShiftPicker shifts={shifts} disabled={isSaving} onPick={fillShift} />}
        <div
          className="mt-3 overflow-x-auto border border-grid"
          onFocus={(event) => {
            if (event.target instanceof HTMLInputElement && event.target.dataset.date) lastCell.current = event.target;
          }}
        >
          <div className={`${SCHEDULE_GRID} bg-[#5d5d66] text-xs font-bold text-white`}>
            <span className="flex items-center justify-center">Posisi</span>
            <span className="sticky left-0 z-10 flex items-center justify-center border-l border-grid bg-[#5d5d66]">Nama</span>
            {days.map((d) => (
              <DayHeader key={d.date} day={d} canEdit={canEdit} />
            ))}
          </div>
          {/* Pembatas mengikuti tempatnya, bukan orangnya, supaya blok divisi tidak terpecah saat ada yang menggantikan. */}
          <ul>
            {ordered.map((person, i) => (
              <ScheduleRow
                key={person.personId} person={person} days={days} textOf={textOf} isChanged={isChanged} edit={edit} disabled={isSaving} canEdit={canEdit}
                isNewDivision={sort === "position" && i > 0 && grouped[i]?.division !== grouped[i - 1]?.division}
                today={today} groups={groups} onPick={(personId) => swap(person, personId)}
              />
            ))}
          </ul>
        </div>
      </Card>
      {canEdit && (
        <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-end gap-x-4 gap-y-1 rounded-xl border border-line bg-card px-4 py-3 sm:px-5">
          <span aria-live="polite" className="mr-auto text-muted">
            {count > 0 ? `${count} kotak belum disimpan` : "Semua sudah tersimpan"}
          </span>
          <p role="alert" className="font-medium text-danger">
            {problem}
          </p>
          <button type="button" onClick={save} disabled={isSaving || count === 0} className={`${BUTTON} bg-accent text-on-accent hover:bg-accent-dark`}>
            {isSaving ? "Menyimpan..." : "Simpan jadwal"}
          </button>
        </div>
      )}
    </>
  );
}
