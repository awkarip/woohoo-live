import { FormDialog } from "@/components/FormDialog";
import { saveDayColor } from "@/data/schedule-actions";
import { DAY_COLORS } from "@/domain/schedule";
import { formatLabel } from "@/lib/format";
import { dayToneOf } from "../lib/day-tone";
import type { ScheduleDay } from "./ScheduleForm";

/** Hari dan tanggalnya satu tombol, jadi warnanya selalu berubah bersama. */
export function DayHeader({ day, canEdit }: { day: ScheduleDay; canEdit: boolean }) {
  const tone = dayToneOf(day.color);
  const label = (
    <>
      <span className={`block py-0.5 ${day.isToday ? "underline decoration-2 underline-offset-2" : ""}`}>{day.label}</span>
      <span className="block border-t border-grid py-0.5 font-medium">{day.day}</span>
    </>
  );
  const style = { background: tone.fill, color: tone.ink };
  if (!canEdit) {
    return (
      <div className="border-l border-grid text-center" style={style}>
        {label}
      </div>
    );
  }
  return (
    <div className="border-l border-grid text-center" style={style}>
      <FormDialog
        trigger={label}
        triggerLabel={`Ubah warna ${day.label} ${day.day}${day.isToday ? ", hari ini" : ""}`}
        triggerClassName="block w-full cursor-pointer hover:opacity-80"
        title={`Warna ${day.label}, ${day.day}`}
        action={saveDayColor}
      >
        <input type="hidden" name="date" value={day.date} />
        <fieldset className="grid grid-cols-2 gap-2 text-sm font-semibold sm:grid-cols-4">
          <legend className="sr-only">Pilih warna</legend>
          {[null, ...DAY_COLORS].map((color) => {
            const { fill, ink } = dayToneOf(color);
            return (
              <label
                key={color ?? "ABU"}
                style={{ background: fill, color: ink }}
                className="flex min-h-10 cursor-pointer items-center justify-center rounded-lg outline-offset-2 has-checked:outline-3 has-checked:outline-ink has-focus-visible:outline-3 has-focus-visible:outline-accent"
              >
                <input type="radio" name="color" value={color ?? ""} defaultChecked={color === day.color} className="sr-only" />
                {color ? formatLabel(color) : "Abu-abu"}
              </label>
            );
          })}
        </fieldset>
        <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="wholeWeek" value="yes" className="size-4 accent-accent" />
          Pakai untuk semua hari di minggu ini
        </label>
      </FormDialog>
    </div>
  );
}
