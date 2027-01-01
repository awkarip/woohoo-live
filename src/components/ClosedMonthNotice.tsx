import { formatMonth } from "@/lib/format";

export function ClosedMonthNotice({ month }: { month: string }) {
  return (
    <p className="rounded-xl border border-line bg-card px-4 py-3 text-muted">
      <b className="text-ink">{formatMonth(month)} sudah tutup buku.</b> Datanya tidak bisa ditambah atau diubah. Hanya owner yang bisa membukanya lagi.
    </p>
  );
}
