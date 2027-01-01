import { formatLabel } from "@/lib/format";

const TONES: Record<string, string> = {
  HADIR: "bg-good-soft text-good",
  AKTIF: "bg-good-soft text-good",
  "PERLU KONFIRMASI": "bg-warn-soft text-warn",
  LUNAS: "bg-good-soft text-good",
  DISETUJUI: "bg-good-soft text-good",
  DITOLAK: "bg-danger-soft text-danger",
  "TIDAK MASUK": "bg-danger-soft text-danger",
  // Sama dengan warna di jadwal (cell-tone.ts).
  "TANPA KETERANGAN": "bg-[#ffb27a] text-[#16161d]",
  SAKIT: "bg-[#ffe680] text-[#16161d]",
  IZIN: "bg-[#bcd9ff] text-[#16161d]",
  CUTI: "bg-good-soft text-good",
  "PUBLIC HOLIDAY": "bg-good-soft text-good",
  DITUTUP: "bg-good-soft text-good",
  LENGKAP: "bg-good-soft text-good",
  DIBAYAR: "bg-good-soft text-good",
  "PERLU DICEK": "bg-warn-soft text-warn",
  "BELUM LAPOR": "bg-warn-soft text-warn",
  "BELUM DIISI": "bg-warn-soft text-warn",
  DICICIL: "bg-warn-soft text-warn",
  "LEWAT JATUH TEMPO": "bg-danger-soft text-danger",
};

/** Label status. Status kosong ditampilkan sebagai peringatan. */
export function Tag({ value }: { value: string | null }) {
  const tone = value ? (TONES[value] ?? "bg-fill text-muted") : "bg-warn-soft text-warn";
  return (
    <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${tone}`}>
      {value ? formatLabel(value) : "Kosong"}
    </span>
  );
}
