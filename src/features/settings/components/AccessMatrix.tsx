import { Card } from "@/components/Card";
import { can, ROLE_LABELS, type Area } from "@/domain/access";
import { ROLES } from "@/domain/types";

const ROWS: { label: string; area: Area }[] = [
  { label: "Jadwal saya", area: "own" },
  { label: "Lihat jadwal dan absensi host", area: "attendance" },
  { label: "Ubah jadwal dan absensi host", area: "live" },
  { label: "Beranda, Input Live, laporan host, Rekap Live, Host & Akun", area: "live" },
  { label: "Kas, tanpa gaji dan saldo", area: "cash" },
  { label: "Absensi karyawan, Keuangan, Gaji, Pengaturan", area: "finance" },
];

/** Diambil dari aturan akses yang sama dengan menunya, jadi tidak bisa berbeda. */
export function AccessMatrix() {
  return (
    <Card title="Yang bisa dibuka tiap role">
      <div className="relative overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <th className="py-2 pr-2 text-left">Bagian</th>
              {ROLES.map((role) => (
                <th key={role} className="px-2 py-2 text-center">
                  {ROLE_LABELS[role]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {ROWS.map(({ label, area }) => (
              <tr key={label}>
                <td className="py-2 pr-2">{label}</td>
                {ROLES.map((role) => (
                  <td key={role} className="px-2 py-2 text-center">
                    {can(role, area) ? <b className="font-semibold text-good">Bisa</b> : <span className="text-muted">-</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
