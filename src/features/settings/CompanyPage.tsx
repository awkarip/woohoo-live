import { Card } from "@/components/Card";
import { DownloadLink } from "@/components/DownloadLink";
import { PageBody, PageHeader } from "@/components/PageHeader";
import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { formatMinutes } from "@/lib/format";
import { pageTitle } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import { CompanyDialog, ShiftsDialog } from "./components/CompanyDialogs";
import { backupYears } from "./lib/backup-years";

export async function CompanyPage() {
  const viewer = await requireAccess("finance");
  const [company, balance, latest] = await Promise.all([queries.getCompany(viewer), queries.getFirstBalance(viewer), queries.getLatestMonth(viewer)]);
  const profile = [
    ["Nama", viewer.agencyName],
    ["Alamat", company.address || "Belum diisi"],
    ["Yang menyetujui slip", company.approver || "Nama perusahaan"],
  ] as const;

  return (
    <>
      <PageHeader {...pageTitle("settings", "company")} />
      <PageBody>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card title="Profil perusahaan" subtitle="Tampil di menu, gambar jadwal, dan slip gaji." action={<CompanyDialog name={viewer.agencyName} company={company} />}>
            <dl className="divide-y divide-line">
              {profile.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-6 py-2">
                  <dt className="shrink-0 text-muted">{label}</dt>
                  <dd className="text-right font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <div className="min-w-0 space-y-5">
            <Card title="Pilihan jam masuk" subtitle="Muncul sebagai tombol di halaman Jadwal, jadi jamnya tinggal diklik." action={<ShiftsDialog shifts={company.shifts} />}>
              {company.shifts.length === 0 ? (
                <p className="py-2 text-muted">Belum ada. Jadwal tetap bisa diketik sendiri.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {company.shifts.map(({ name, startMin }) => (
                    <li key={name} className="flex justify-between gap-3 py-2">
                      <span>{name}</span>
                      <b className="tabular-nums">{formatMinutes(startMin)}</b>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Cadangan data" subtitle="Satu file Excel per tahun: host, karyawan, live, jadwal, kas, utang, dan slip yang sudah dibayar. Foto dan password tidak ikut.">
              <div className="flex flex-wrap gap-2">
                {backupYears(balance?.month ?? latest, latest).map((year) => (
                  <DownloadLink key={year} href={hrefWith(ROUTES.settingsExport, { year })} label={`Unduh ${year}`} />
                ))}
              </div>
            </Card>
          </div>
        </div>
      </PageBody>
    </>
  );
}
