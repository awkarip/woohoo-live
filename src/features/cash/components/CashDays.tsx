import { Chevron } from "@/components/Chevron";
import type { CashDay } from "@/domain/cash-insight";
import { formatDay, formatRupiah, formatWeekday } from "@/lib/format";
import { CashRows, type CashRowsProps } from "./CashRows";

interface CashDaysProps extends Omit<CashRowsProps, "transactions" | "showDate"> {
  days: CashDay[];
  /** Manager tidak melihat gaji, jadi total harinya tidak ditampilkan. */
  showTotals: boolean;
  /** Hasil pencarian langsung terlihat semua. */
  isOpen: boolean;
}

/** Transaksi dikelompokkan per hari, dengan urutan dari halaman. Hanya hari paling atas yang terbuka, supaya daftarnya pendek. */
export function CashDays({ days, showTotals, isOpen, ...lists }: CashDaysProps) {
  return days.map((day, i) => (
    <details key={`${day.date}-${isOpen}`} open={isOpen || i === 0} className="group border-t border-line">
      <summary className="flex cursor-pointer list-none justify-between gap-3 px-4 py-2 font-semibold group-open:bg-page hover:bg-page [&::-webkit-details-marker]:hidden">
        <span className="whitespace-nowrap">
          <Chevron className="mr-1.5 align-[-2px] group-open:rotate-0" />
          {formatWeekday(day.date)}, {formatDay(day.date)}
          <span className="ml-2 text-xs font-normal text-muted max-sm:hidden">{day.transactions.length} transaksi</span>
        </span>
        {showTotals && (
          <span className="flex flex-wrap justify-end gap-x-3 text-[13px] font-medium whitespace-nowrap tabular-nums">
            {day.income > 0 && <span className="text-good">+{formatRupiah(day.income)}</span>}
            {day.expense > 0 && <span className="text-muted">-{formatRupiah(day.expense)}</span>}
          </span>
        )}
      </summary>
      <div className="border-t border-line">
        <CashRows transactions={day.transactions} {...lists} />
      </div>
    </details>
  ));
}
