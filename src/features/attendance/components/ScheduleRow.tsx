import type { PersonKind } from "@/domain/attendance";
import { parseCell } from "@/domain/schedule";
import { toneOf } from "../lib/cell-tone";
import { RemovePersonDialog } from "./PersonDialogs";
import { PersonPicker } from "./PersonPicker";
import type { ScheduleDay, SchedulePerson } from "./ScheduleForm";

/** Kalau layarnya sempit tabelnya digeser ke samping, dan kolom nama tetap di tempat. */
export const SCHEDULE_GRID = "grid w-max min-w-full grid-cols-[100px_140px_repeat(7,76px)] md:w-full md:min-w-[650px] md:grid-cols-[98px_minmax(88px,1.3fr)_repeat(7,minmax(66px,1fr))]";

interface ScheduleRowProps {
  person: SchedulePerson;
  days: ScheduleDay[];
  textOf: (personId: string, date: string) => string;
  isChanged: (personId: string, date: string) => boolean;
  edit: (changes: { kind: PersonKind; personId: string; date: string; text: string }[]) => void;
  disabled: boolean;
  canEdit: boolean;
  /** Blok kosong di atas orang pertama dari divisi berikutnya. */
  isNewDivision: boolean;
  today: string;
  /** Menaruh orang yang dipilih di baris ini. */
  onPick: (personId: string) => void;
  groups: SchedulePerson[][];
}

export function ScheduleRow({ person, days, textOf, isChanged, edit, disabled, canEdit, isNewDivision, today, onPick, groups }: ScheduleRowProps) {
  const { kind, personId, name, division, isActive } = person;
  const openDays = days.filter((d) => !d.isLocked);
  const first = openDays.map((d) => textOf(personId, d.date).trim()).find((text) => typeof readValue(text) === "object" && readValue(text) !== null);
  const fillEmpty = () => edit(openDays.filter((d) => !textOf(personId, d.date).trim()).map((d) => ({ kind, personId, date: d.date, text: first ?? "" })));
  const hasEmpty = openDays.some((d) => !textOf(personId, d.date).trim());

  return (
    <li className={`group/row ${SCHEDULE_GRID} ${isNewDivision ? "border-t-[16px] border-band" : "border-t border-grid"}`}>
      <span className="flex items-center justify-center px-1.5 text-xs whitespace-nowrap text-muted">{division}</span>
      <span className="sticky left-0 z-10 flex items-center justify-between gap-1 border-l border-grid bg-card px-2">
        {canEdit ? <PersonPicker person={person} groups={groups} disabled={disabled} onPick={onPick} /> : <b className="truncate text-[13px] font-semibold">{name}</b>}
        {canEdit && first && hasEmpty && (
          <button
            type="button"
            onClick={fillEmpty}
            disabled={disabled}
            title="Isi hari yang kosong dengan jam pertama"
            aria-label={`Isi hari kosong ${name} dengan jam pertama`}
            className="cursor-pointer rounded text-xs font-semibold whitespace-nowrap text-accent"
          >
            Isi
          </button>
        )}
        {canEdit && isActive && <RemovePersonDialog person={person} today={today} />}
      </span>
      {days.map((d) => {
        const text = textOf(personId, d.date);
        const value = readValue(text);
        const tone = toneOf(text);
        const ring = value === null ? "ring-2 ring-inset ring-danger" : isChanged(personId, d.date) ? "ring-2 ring-inset ring-warn" : "";
        return (
          <input
            key={d.date}
            data-person={personId}
            data-date={d.date}
            type="text"
            autoComplete="off"
            aria-label={`${name}, ${d.label} ${d.day}`}
            aria-invalid={value === null || undefined}
            value={text}
            maxLength={5}
            disabled={disabled || d.isLocked}
            readOnly={!canEdit}
            onChange={(event) => edit([{ kind, personId, date: d.date, text: event.target.value }])}
            className={`h-8 w-full min-w-0 border-l border-grid text-center text-base font-medium disabled:opacity-60 md:h-6 md:text-[13px] ${ring}`}
            style={{ background: tone?.fill ?? "var(--color-card)", color: tone?.ink }}
          />
        );
      })}
    </li>
  );
}

/** null kalau tidak terbaca. */
function readValue(text: string) {
  const parsed = parseCell(text);
  return parsed.ok ? parsed.value : null;
}
