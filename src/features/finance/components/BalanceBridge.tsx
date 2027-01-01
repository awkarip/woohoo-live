import { Card } from "@/components/Card";
import { shiftMonth } from "@/domain/calendar";
import { balanceBridge } from "@/domain/finance-report";
import { totalBalance } from "@/domain/wallet";
import { formatMonth, formatRupiah } from "@/lib/format";
import type { FinanceData } from "../lib/load-finance";

const signed = (value: number) => `${value > 0 ? "+" : ""}${formatRupiah(value)}`;

/** Menjawab "labanya segini, kok saldonya segitu?". */
export function BalanceBridge({ data }: { data: Pick<FinanceData, "report" | "start" | "end" | "month"> }) {
  const { report, start, end, month } = data;
  if (start.size === 0) return null;
  const { opening, income, expense, excluded, unknown, closing } = balanceBridge(report, totalBalance(start), totalBalance(end));
  const rows = [
    { key: "income", name: "Pendapatan usaha", value: income },
    { key: "expense", name: "Biaya usaha", value: -expense },
    ...excluded.map((line) => ({ key: line.key, name: line.name, value: line.current, note: "di luar laba rugi" })),
    ...(unknown === 0 ? [] : [{ key: "unknown", name: "Kategori tidak dikenal", value: unknown }]),
  ];
  return (
    <Card title="Dari saldo awal ke saldo akhir" subtitle="Kenapa saldo berubah di periode ini.">
      <dl className="divide-y divide-line tabular-nums">
        <Line name="Saldo awal" value={formatRupiah(opening)} isBold />
        {rows.map((row) => (
          <Line key={row.key} name={row.name} note={"note" in row ? row.note : undefined} value={signed(row.value)} />
        ))}
        <Line name="Saldo akhir" value={formatRupiah(closing)} isBold />
      </dl>
      {closing < 0 && (
        <p className="mt-2 text-[13px] text-warn">
          Minusnya terbawa menjadi saldo awal {formatMonth(shiftMonth(month, 1))}. Uang asli tidak bisa di bawah nol, jadi cek uang masuk yang belum dicatat, uang talangan, atau saldo awalnya.
        </p>
      )}
    </Card>
  );
}

function Line({ name, note, value, isBold = false }: { name: string; note?: string; value: string; isBold?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-2 ${isBold ? "font-bold" : ""}`}>
      <dt className="min-w-0">
        {name}
        {note && <span className="ml-1.5 text-xs text-muted">{note}</span>}
      </dt>
      <dd className="whitespace-nowrap">{value}</dd>
    </div>
  );
}
