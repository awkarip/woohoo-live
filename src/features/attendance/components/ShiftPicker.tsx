import type { Shift } from "@/domain/company";
import { formatMinutes } from "@/lib/format";

interface ShiftPickerProps {
  shifts: Shift[];
  disabled: boolean;
  onPick: (text: string) => void;
}

/** Tombol jam dari Pengaturan. Mengisi kotak yang terakhir diklik. */
export function ShiftPicker({ shifts, disabled, onPick }: ShiftPickerProps) {
  if (shifts.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-muted">Klik kotak, lalu pilih jamnya:</span>
      {shifts.map(({ name, startMin }) => {
        const time = formatMinutes(startMin);
        return (
          <button
            key={name}
            type="button"
            disabled={disabled}
            // Fokusnya tetap di kotak jadwal, supaya keyboard HP tidak menutup dan membuka lagi.
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(time.replace(/:00$/, ""))}
            className="min-h-8 cursor-pointer rounded-lg border border-line bg-card px-3 font-semibold hover:border-muted disabled:cursor-default disabled:opacity-60"
          >
            {name} <span className="font-normal text-muted tabular-nums">{time}</span>
          </button>
        );
      })}
    </div>
  );
}
