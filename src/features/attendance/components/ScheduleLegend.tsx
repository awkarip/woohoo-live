import { LEGEND } from "../lib/cell-tone";

export function ScheduleLegend({ canEdit }: { canEdit: boolean }) {
  return (
    <div className="space-y-2">
      <p className="text-muted">
        {canEdit ? "Isi jam masuk seperti 9 atau 18:30, atau ketik kodenya. Kosong berarti belum dijadwalkan. Klik nama untuk pilih orang lain, atau harinya untuk ganti warna." : "Isinya jam masuk. Kosong berarti belum dijadwalkan."}
      </p>
      <ul className="flex flex-wrap gap-1.5 text-xs font-semibold">
        {LEGEND.map(({ code, tone }) => (
          <li key={tone.legend} style={{ background: tone.fill, color: tone.ink }} className="rounded px-2 py-0.5">
            <b className="mr-1.5">{code}</b>
            {tone.legend}
          </li>
        ))}
      </ul>
    </div>
  );
}
