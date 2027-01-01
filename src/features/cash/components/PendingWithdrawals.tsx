import { Card } from "@/components/Card";
import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { rateForMonth } from "@/domain/finance";
import { buildAccountPayouts, pendingWithdrawals, splitPayouts } from "@/domain/payout";
import type { TiktokAccount } from "@/domain/types";
import { formatMonth, formatRupiah } from "@/lib/format";

interface PendingWithdrawalsProps {
  viewer: Viewer;
  /** Bulan live, bukan bulan uangnya masuk. */
  month: string;
  accounts: TiktokAccount[];
}

/** Akun yang hasil live-nya belum ditarik semua. Hanya untuk owner. */
export async function PendingWithdrawals({ viewer, month, accounts }: PendingWithdrawalsProps) {
  const [sessions, payouts, rates] = await Promise.all([queries.listSessionsByMonth(viewer, month), queries.listPayouts(viewer, month), queries.listRates(viewer)]);
  const rate = rateForMonth(Object.fromEntries(rates.map((r) => [r.month, r.rate])), month);
  const rows = buildAccountPayouts(sessions, splitPayouts(payouts).gifts, accounts, rate);
  const pending = pendingWithdrawals(rows);
  const unassigned = rows.find((row) => row.accountId === null)?.withdrawn ?? 0;
  const title = `Belum ditarik, live ${formatMonth(month)}`;

  if (rate === null) return <Card title={title}><p className="text-muted">Isi kurs bulan ini dulu di Pengaturan, supaya sisanya bisa dihitung.</p></Card>;
  return (
    <Card title={title} subtitle={`Kira-kira ${formatRupiah(pending.reduce((sum, row) => sum + row.remaining, 0))}, dihitung dari USD di Input Live.`}>
      {pending.length === 0 && <p className="text-muted">Semua akun sudah ditarik.</p>}
      <ul className="max-h-80 divide-y divide-line overflow-y-auto">
        {pending.map((row) => (
          <li key={row.accountId} className="flex items-baseline justify-between gap-3 py-1.5">
            <span className="min-w-0 truncate font-medium">@{row.username}</span>
            <span className="text-right whitespace-nowrap tabular-nums">
              <b className="font-semibold">{formatRupiah(row.remaining)}</b>
              <span className="block text-xs text-muted">{row.withdrawn > 0 ? `sudah ${formatRupiah(row.withdrawn)}` : "belum pernah ditarik"}</span>
            </span>
          </li>
        ))}
      </ul>
      {unassigned > 0 && <p className="mt-2 text-[13px] text-warn">Ada {formatRupiah(unassigned)} yang akunnya belum dipilih, jadi sisa di atas bisa kelebihan.</p>}
    </Card>
  );
}
