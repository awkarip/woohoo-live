import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/Card";
import { PageBody, PageHeader } from "@/components/PageHeader";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { monthOf, todayInJakarta } from "@/domain/calendar";
import { formatMonth, formatRupiah } from "@/lib/format";
import { MonthAmountDialog } from "./_components/MonthAmountDialog";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const viewer = await getViewer();
  if (viewer.role !== "owner") notFound();
  const [rates, balance] = await Promise.all([queries.listRates(viewer), queries.getFirstBalance(viewer)]);
  const thisMonth = monthOf(todayInJakarta());

  return (
    <>
      <PageHeader title="Pengaturan" />
      <PageBody>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card
            title="Kurs USD"
            subtitle="Bulan yang belum punya kurs memakai kurs bulan terakhir sebelumnya."
            action={<MonthAmountDialog kind="rate" primary trigger="Isi kurs" month={thisMonth} />}
          >
            {rates.length === 0 && <p className="py-4 text-center text-muted">Belum ada kurs, jadi omzet belum bisa dihitung.</p>}
            <ul className="divide-y divide-line">
              {rates.map(({ month, rate }) => (
                <li key={month} className="flex items-center justify-between gap-3 py-2">
                  <span className="flex-1">{formatMonth(month)}</span>
                  <b>{formatRupiah(rate)}</b>
                  <MonthAmountDialog kind="rate" trigger="Ubah" month={month} amount={rate} />
                </li>
              ))}
            </ul>
          </Card>
          <Card
            title="Saldo awal kas"
            subtitle="Cukup diisi sekali, untuk bulan pertama. Bulan berikutnya dihitung dari transaksi kas."
            action={!balance && <MonthAmountDialog kind="balance" primary trigger="Isi saldo awal" month={thisMonth} />}
          >
            {balance ? (
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="flex-1">Awal {formatMonth(balance.month)}</span>
                <b>{formatRupiah(balance.amount)}</b>
                <MonthAmountDialog kind="balance" trigger="Ubah" month={balance.month} amount={balance.amount} />
              </div>
            ) : (
              <p className="py-4 text-center text-muted">Belum diisi, jadi saldo di Beranda belum bisa dihitung.</p>
            )}
          </Card>
        </div>
      </PageBody>
    </>
  );
}
