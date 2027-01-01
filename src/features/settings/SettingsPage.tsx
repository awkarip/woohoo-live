import { Card } from "@/components/Card";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { Fold } from "@/components/Fold";
import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { monthOf, todayInJakarta } from "@/domain/calendar";
import { rateChanges } from "@/domain/rate";
import { formatMonth, formatRupiah } from "@/lib/format";
import { pageTitle } from "@/lib/navigation";
import { CategoriesCard } from "./components/CategoriesCard";
import { MonthAmountDialog } from "./components/MonthAmountDialog";
import { WalletsCard } from "./components/WalletsCard";

export async function SettingsPage() {
  const viewer = await requireAccess("finance");
  const [rates, balance, wallets, categories] = await Promise.all([
    queries.listRates(viewer),
    queries.getFirstBalance(viewer),
    queries.listWallets(viewer),
    queries.listCashCategories(viewer),
  ]);
  const changes = rateChanges(rates);
  const thisMonth = monthOf(todayInJakarta());

  return (
    <>
      <PageHeader {...pageTitle("settings", "settings")} />
      <PageBody>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-5">
            <Card
              title="Kurs USD"
              subtitle="Berlaku sejak bulannya, sampai ada kurs yang berbeda."
              action={<MonthAmountDialog kind="rate" isNew trigger="Isi kurs" month={thisMonth} />}
            >
              {rates.length === 0 && <p className="py-4 text-center text-muted">Belum ada kurs, jadi omzet belum bisa dihitung.</p>}
              <RateList rates={changes} />
              {changes.length < rates.length && (
                <Fold title="Semua bulan" note={`${rates.length} bulan`}>
                  <RateList rates={rates} />
                </Fold>
              )}
            </Card>
            <Card
              title="Saldo awal kas"
              subtitle="Cukup diisi sekali, untuk bulan pertama. Uangnya tercatat di rekening utama."
              action={!balance && <MonthAmountDialog kind="balance" isNew trigger="Isi saldo awal" month={thisMonth} />}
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
            <WalletsCard wallets={wallets} />
          </div>
          <CategoriesCard categories={categories} />
        </div>
      </PageBody>
    </>
  );
}

function RateList({ rates }: { rates: Awaited<ReturnType<typeof queries.listRates>> }) {
  return (
    <ul className="divide-y divide-line">
      {rates.map(({ month, rate }) => (
        <li key={month} className="flex items-center justify-between gap-3 py-2">
          <span className="flex-1">{formatMonth(month)}</span>
          <b>{formatRupiah(rate)}</b>
          <MonthAmountDialog kind="rate" trigger="Ubah" month={month} amount={rate} />
        </li>
      ))}
    </ul>
  );
}
