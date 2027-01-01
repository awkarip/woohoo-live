import { KpiGrid } from "@/components/KpiGrid";
import { absentDays, type RecapTotal } from "@/domain/attendance-recap";
import { formatMinutes, formatNumber, formatPercent } from "@/lib/format";

/** Ringkasan satu baris, supaya tabelnya langsung kelihatan. */
export function RecapCards({ total }: { total: RecapTotal }) {
  const missed = total.absent["TIDAK MASUK"];
  const items = [
    { title: "Kehadiran", value: total.presence === null ? "-" : formatPercent(total.presence), note: `${formatNumber(total.days)} hari hadir` },
    { title: "Telat", value: `${formatNumber(total.lateDays)} hari`, note: `Total ${formatNumber(total.lateMin)} menit` },
    { title: "Tidak hadir", value: `${formatNumber(absentDays(total))} hari`, note: missed > 0 ? `${missed} belum ada keterangan` : "Semua ada keterangan" },
    { title: "Total jam", value: formatMinutes(total.workedMin), note: total.averageMin === null ? "Belum ada jam lengkap" : `Rata-rata ${formatMinutes(total.averageMin)}/hari` },
    { title: "Perlu dicek", value: `${formatNumber(total.needsCheck)} hari`, note: "Lupa scan atau janggal" },
  ];
  return <KpiGrid cards={items} />;
}
