import { formatLabel } from "@/lib/format";

const TONES: Record<string, string> = {
  HADIR: "bg-good-soft text-good",
  AKTIF: "bg-good-soft text-good",
  "PERLU KONFIRMASI": "bg-warn-soft text-warn",
};

/** Label status. Status kosong ditampilkan sebagai peringatan. */
export function Tag({ value }: { value: string | null }) {
  const tone = value ? (TONES[value] ?? "bg-page text-muted") : "bg-warn-soft text-warn";
  return (
    <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${tone}`}>
      {value ? formatLabel(value) : "Kosong"}
    </span>
  );
}
