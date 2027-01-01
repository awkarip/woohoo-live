import { Card } from "@/components/Card";
import { KpiGrid } from "@/components/KpiGrid";
import { COMMISSION_PROBLEMS, formatMonth, formatRupiah, formatUsd } from "@/lib/format";
import type { FinanceData } from "../lib/load-finance";
import type { PayoutData } from "../lib/load-obligations";
import { AccountPayoutTable } from "./AccountPayoutTable";
import { PayoutList } from "./PayoutList";
import { PayoutTable } from "./PayoutTable";

export function PayoutTab({ data, payout }: { data: FinanceData; payout: PayoutData }) {
  const { month, gifts, sosbuzz, saweria, commissions, commission, accounts, byAccount, rows } = payout;
  const current = rows[0];
  const difference = current?.difference ?? null;
  const name = formatMonth(month);
  const dialog = { categories: data.categories, wallets: data.wallets, accounts, liveMonth: month };

  return (
    <>
      <KpiGrid
        cards={[
          {
            title: `Perkiraan koin ${name}`,
            value: current?.estimated == null ? "Kurs kosong" : formatRupiah(current.estimated),
            note: formatUsd(current?.liveUsd ?? 0),
          },
          {
            title: "Koin sudah ditarik",
            value: formatRupiah(current?.paidGross ?? 0),
            note:
              difference === null
                ? "Isi kurs untuk melihat selisihnya"
                : `Sebelum potongan, ${formatRupiah(Math.abs(difference))} ${difference > 0 ? "lebih" : "kurang"} dari perkiraan`,
          },
          { title: "Pendapatan agency", value: formatRupiah(commission.total), note: "Gabungan semua host di Backstage" },
        ]}
      />
      <Card title="Pendapatan koin per akun" subtitle={`Hasil live ${name} dibanding uang yang sudah ditarik dari akunnya.`}>
        <AccountPayoutTable rows={byAccount} />
      </Card>
      <PayoutList
        {...dialog}
        kind="gift"
        title={`Penarikan koin untuk live ${name}`}
        subtitle="Dikelompokkan menurut bulan live, bukan bulan uangnya masuk."
        empty="Belum ada penarikan untuk bulan live ini."
        payouts={gifts}
      />
      <PayoutList
        {...dialog}
        kind="sosbuzz"
        title={`Pendapatan Saweria (sosbuzz) untuk live ${name}`}
        subtitle="Dipisah dari koin, jadi tidak dibandingkan dengan USD live."
        empty="Belum ada Saweria yang dicatat masuk kas untuk bulan live ini."
        payouts={sosbuzz}
      >
        {saweria.recorded > 0 && (
          <p className="pb-1">
            Di isian gaji host <b>{formatRupiah(saweria.recorded)}</b>, sudah masuk kas <b>{formatRupiah(saweria.received)}</b>
            {saweria.remaining > 0 && <span className="text-warn">, belum masuk <b>{formatRupiah(saweria.remaining)}</b></span>}
          </p>
        )}
      </PayoutList>
      <PayoutList
        {...dialog}
        kind="commission"
        title={`Pendapatan agency ${name}`}
        subtitle="Cair sekaligus untuk semua host. Bagian host luar diambil dari rinciannya di menu Gaji, Host luar."
        empty="Belum ada komisi untuk bulan ini."
        payouts={commissions}
      >
        {commission.total > 0 && (
          <p className="pb-1">
            Akun agensi <b>{formatRupiah(commission.own)}</b>, host luar <b>{formatRupiah(commission.outside)}</b>
          </p>
        )}
        {commission.problem && <p className="pb-1 text-[13px] text-warn">{COMMISSION_PROBLEMS[commission.problem]}</p>}
      </PayoutList>
      <Card title="Koin enam bulan terakhir" subtitle="Perkiraan memakai USD di Input Live dikali kurs bulan itu. Pendapatan agency tidak ikut.">
        <PayoutTable rows={rows.filter((row, i) => i === 0 || row.liveUsd > 0 || row.paidGross > 0)} />
      </Card>
    </>
  );
}
