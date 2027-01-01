import { BrandMark } from "@/components/BrandMark";
import type { Company } from "@/domain/company";
import { formatDate, formatMonthLong, formatNumber, formatRupiah } from "@/lib/format";
import { terbilang } from "@/lib/terbilang";
import type { Line } from "../lib/payslip-lines";
import type { Slip } from "../lib/slip";

const HEAD = "flex justify-between gap-3 border-b border-line bg-fill px-3 py-1.5 font-bold";
const ROLE_LABELS: Record<Slip["kind"], string> = { host: "Status", staff: "Jabatan", creator: "Akun", agent: "Keterangan" };

function Info({ rows }: { rows: [label: string, value: string][] }) {
  return (
    <dl className="grid grid-cols-[7rem_minmax(0,1fr)] content-start gap-y-1">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd>: {value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Satu sisi tabel. Totalnya selalu di bawah, supaya sejajar dengan sisi sebelahnya. */
function Amounts({ title, lines, totalLabel, total }: { title: string; lines: Line[]; totalLabel: string; total: number }) {
  return (
    <section className="flex flex-col">
      <h3 className={HEAD}>
        <span>{title}</span>
        <span>Jumlah (Rp)</span>
      </h3>
      <dl className="flex flex-1 flex-col">
        {lines.map(([label, amount]) => (
          <div key={label} className="flex justify-between gap-3 px-3 py-1">
            <dt>{label}</dt>
            <dd className="tabular-nums">{amount === 0 ? "-" : formatNumber(amount)}</dd>
          </div>
        ))}
        <div className="mt-auto pt-1">
          <div className="flex justify-between gap-3 border-t border-line px-3 py-1.5 font-bold">
            <dt>{totalLabel}</dt>
            <dd className="tabular-nums">{formatNumber(total)}</dd>
          </div>
        </div>
      </dl>
    </section>
  );
}

function Signature({ label, name }: { label: string; name: string }) {
  return (
    <div>
      <p>{label},</p>
      <p className="mt-16 border-t border-ink pt-1 font-bold">{name}</p>
    </div>
  );
}

/** Bagian yang dicetak dan diberikan ke penerima gaji. Peringatan untuk owner tidak ditaruh di sini. */
export function PayslipSheet({ slip, month, agencyName, company }: { slip: Slip; month: string; agencyName: string; company: Company }) {
  const hasDeductions = slip.deductions.length > 0;
  return (
    <article className="paper mx-auto w-full max-w-[210mm] min-w-0 border border-line bg-card p-5 text-[13px] leading-normal text-ink sm:p-10 print:max-w-none print:border-0 print:p-[16mm]">
      <header className="flex items-center justify-between gap-4 border-b-2 border-ink pb-3">
        <div className="flex items-center gap-3">
          <BrandMark />
          <div>
            <p className="text-[15px] leading-tight font-bold">{agencyName}</p>
            {company.address && <p className="mt-0.5 max-w-80 text-[11px] leading-snug text-muted">{company.address}</p>}
          </div>
        </div>
        <h2 className="shrink-0 text-[17px] leading-tight font-bold uppercase">{slip.title}</h2>
      </header>

      <div className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-2 print:grid-cols-2">
        <Info rows={[["Nama", slip.name], [ROLE_LABELS[slip.kind], slip.role]]} />
        <Info rows={[["Periode", formatMonthLong(month)], ["Tanggal bayar", slip.paid ? formatDate(slip.paid.date) : "Belum dibayar"]]} />
      </div>

      <div className="border border-line">
        <div className={hasDeductions ? "grid divide-line max-sm:divide-y sm:grid-cols-2 sm:divide-x print:grid-cols-2 print:divide-x print:divide-y-0" : ""}>
          <Amounts title="Pendapatan" lines={slip.income} totalLabel={hasDeductions ? "Total pendapatan" : "Total"} total={slip.gross} />
          {hasDeductions && <Amounts title="Potongan" lines={slip.deductions} totalLabel="Total potongan" total={slip.deductionTotal} />}
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t-2 border-ink bg-fill px-3 py-2 font-bold">
          <p>{slip.netLabel}</p>
          <p className="text-[17px] tabular-nums">{formatRupiah(slip.net)}</p>
        </div>
        <p className="border-t border-line px-3 py-1.5">
          <span className="text-muted">Terbilang:</span> <i>{terbilang(slip.net)}</i>
        </p>
      </div>

      <section className="mt-5 border border-line">
        <h3 className={HEAD}>{slip.factsTitle}</h3>
        <dl className="grid gap-x-8 px-3 py-1.5 sm:grid-cols-2 print:grid-cols-2">
          {slip.facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 py-0.5">
              <dt>{label}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {slip.note && <p className="mt-4">Catatan: {slip.note}</p>}

      <footer className="mt-8 break-inside-avoid">
        <div className="grid grid-cols-2 gap-10 sm:gap-32 print:gap-32">
          <Signature label="Diterima oleh" name={slip.name} />
          <Signature label="Disetujui oleh" name={company.approver || agencyName} />
        </div>
        <p className="mt-8 border-t border-line pt-2 text-[11px] text-muted">
          Dokumen ini bersifat rahasia dan hanya ditujukan untuk penerima yang namanya tercantum di atas.
          {!slip.paid && " Belum dibayar, jadi jumlahnya masih bisa berubah."}
        </p>
      </footer>
    </article>
  );
}
