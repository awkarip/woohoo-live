import Link from "next/link";
import { Card } from "@/components/Card";
import { FormDialog } from "@/components/FormDialog";
import { Tag } from "@/components/Tag";
import { closeMonth, reopenMonth } from "@/data/closing-actions";
import type { ClosingCheck } from "@/data/closing-check";
import { todayInJakarta } from "@/domain/calendar";
import { datesToReview } from "@/domain/closing";
import { formatDate, formatDay, formatMonth, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import type { FinanceData } from "../lib/load-finance";

const moneyOrDash = (value: number | null) => (value === null ? "-" : formatRupiah(value));

export function ClosingTab({ data, check }: { data: FinanceData; check: ClosingCheck }) {
  const { month, closing, closings, warnings } = check;
  const name = formatMonth(month);
  const balance = data.end.size === 0 ? null : [...data.end.values()].reduce((sum, value) => sum + value, 0);
  const profit = data.report.profit.current;
  const changed = closing && (closing.balance !== balance || closing.profit !== profit);
  const dates = datesToReview(check.sessions);
  const problem = closing ? check.reopenProblem : check.closeProblem;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Card title={`Tutup buku ${name}`} action={<Tag value={closing ? "DITUTUP" : "MASIH TERBUKA"} />}>
        <dl className="divide-y divide-line">
          <div className="flex justify-between gap-3 py-2">
            <dt>Saldo akhir</dt>
            <dd className="font-bold tabular-nums">{moneyOrDash(balance)}</dd>
          </div>
          <div className="flex justify-between gap-3 py-2">
            <dt>{profit < 0 ? "Rugi bersih" : "Laba bersih"}</dt>
            <dd className="font-bold tabular-nums">{formatRupiah(profit)}</dd>
          </div>
        </dl>
        {changed && (
          <p className="mt-3 text-[13px] text-warn">
            Saat ditutup, saldonya {moneyOrDash(closing.balance)} dan labanya {moneyOrDash(closing.profit)}. Biasanya beda karena kategori kas
            diubah masuk atau keluar dari laba rugi.
          </p>
        )}
        {!closing && warnings.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-4 text-[13px] text-warn">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}
        {!closing && dates.length > 0 && (
          <details className="mt-3 text-[13px]">
            <summary className="cursor-pointer font-semibold text-accent">Periksa data live, {dates.length} hari</summary>
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
              {dates.map(({ date, count }) => (
                <Link key={date} href={hrefWith(ROUTES.sessions, { date })} className="hover:text-accent">
                  {formatDay(date)} ({count})
                </Link>
              ))}
            </p>
          </details>
        )}
        <div className="mt-4">
          {problem && <p className="text-[13px] text-muted">{problem}</p>}
          {!problem && !closing && (
            <FormDialog trigger={`Tutup buku ${name}`} primary title={`Tutup buku ${name}?`} submitLabel="Tutup buku" action={closeMonth}>
              <input type="hidden" name="month" value={month} />
              <p>Data live, kas, transfer, dan kurs bulan ini akan terkunci untuk semua orang. Kamu bisa membukanya lagi nanti.</p>
            </FormDialog>
          )}
          {!problem && closing && (
            <FormDialog secondary trigger="Buka lagi" title={`Buka lagi ${name}?`} submitLabel="Buka lagi" action={reopenMonth}>
              <input type="hidden" name="month" value={month} />
              <p>Datanya bisa diubah lagi oleh owner dan manager. Pembukaan ini tercatat di log.</p>
            </FormDialog>
          )}
        </div>
      </Card>
      <Card title="Bulan yang sudah ditutup" subtitle="Angkanya disimpan saat bulan itu ditutup.">
        {closings.length === 0 && <p className="py-4 text-center text-muted">Belum ada.</p>}
        <ul className="divide-y divide-line">
          {closings.map((c) => (
            <li key={c.month} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
              <div>
                <Link href={hrefWith(ROUTES.financeClosing, { month: c.month })} className="font-semibold text-accent">
                  {formatMonth(c.month)}
                </Link>
                <p className="text-xs text-muted">Ditutup {formatDate(todayInJakarta(new Date(c.closedAt)))}</p>
              </div>
              <div className="text-right tabular-nums">
                <p>Saldo {moneyOrDash(c.balance)}</p>
                <p className="text-xs text-muted">Laba {moneyOrDash(c.profit)}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
