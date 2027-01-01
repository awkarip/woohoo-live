import Link from "next/link";
import { Card } from "@/components/Card";
import { SortHeader } from "@/components/SortHeader";
import { ABSENCE_STATUSES } from "@/domain/attendance";
import type { PersonRecap, RecapTotal } from "@/domain/attendance-recap";
import { formatLabel, formatMinutes, formatNumber, formatPercent } from "@/lib/format";
import type { SortDirection } from "@/lib/search-params";
import { DivisionGap } from "./DivisionGap";

const NEEDS_ACTION = new Set<string>(["TANPA KETERANGAN", "TIDAK MASUK"]);

interface Column {
  /** Nama pendek untuk URL. */
  key: string;
  /** Angka yang dipakai untuk mengurutkan. */
  order: (total: RecapTotal) => number | null;
  title: string;
  value: (total: RecapTotal) => string | number;
  isAlert?: (total: RecapTotal) => boolean;
}

const COLUMNS: Column[] = [
  { key: "presence", order: (t) => t.presence, title: "Kehadiran", value: (t) => (t.presence === null ? "-" : formatPercent(t.presence)) },
  { key: "days", order: (t) => t.days, title: "Hadir", value: (t) => t.days },
  { key: "late-days", order: (t) => t.lateDays, title: "Hari telat", value: (t) => t.lateDays },
  { key: "late", order: (t) => t.lateMin, title: "Total telat (menit)", value: (t) => formatNumber(t.lateMin) },
  ...ABSENCE_STATUSES.map((status): Column => ({
    key: status.toLowerCase().replaceAll(" ", "-"),
    order: (t) => t.absent[status],
    title: status === "TANPA KETERANGAN" ? "Tanpa ket." : formatLabel(status),
    value: (t) => t.absent[status],
    isAlert: (t) => NEEDS_ACTION.has(status) && t.absent[status] > 0,
  })),
  { key: "off", order: (t) => t.daysOff, title: "Libur", value: (t) => t.daysOff },
  { key: "worked", order: (t) => t.workedMin, title: "Total jam", value: (t) => formatMinutes(t.workedMin) },
  { key: "average", order: (t) => t.averageMin, title: "Rata-rata jam/hari", value: (t) => (t.averageMin === null ? "-" : formatMinutes(t.averageMin)) },
  { key: "check", order: (t) => t.needsCheck, title: "Perlu dicek", value: (t) => t.needsCheck, isAlert: (t) => t.needsCheck > 0 },
];

export const MONTH_SORTS = ["position", "name", ...COLUMNS.map((c) => c.key)];

/** null berarti per posisi. */
export function sortValue(key: string): ((recap: PersonRecap) => string | number | null) | null {
  if (key === "name") return (r) => r.person.name;
  const column = COLUMNS.find((c) => c.key === key);
  return column ? (r) => column.order(r.total) : null;
}

/** Dipakai bersama tabel per tanggal, jadi urutannya selalu sama. */
export interface Sorting {
  sort: string;
  direction: SortDirection;
  hrefFor: (key: string) => string;
}

interface MonthTotalsProps {
  groups: PersonRecap[][];
  hrefOf: (personId: string) => string;
  sorting: Sorting;
}

export function MonthTotals({ groups, hrefOf, sorting: { sort, direction, hrefFor } }: MonthTotalsProps) {
  const header = (key: string) => ({ compact: true, direction: key === sort ? direction : null, href: hrefFor(key) });
  return (
    <Card title="Total per orang" subtitle="Dalam hari, kecuali yang ditulis menit atau jam. Cuti, public holiday, dan libur tidak mengurangi persen kehadiran.">
      <div className="relative overflow-x-auto">
        <table className="w-full text-[13px] tabular-nums">
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <SortHeader label="Posisi" className="px-2 py-2 align-bottom" {...header("position")} />
              <SortHeader label="Nama" className="sticky left-0 z-10 bg-card px-2 py-2 align-bottom" {...header("name")} />
              {COLUMNS.map((c) => (
                <SortHeader key={c.key} label={c.title} numeric className="px-1 py-2 align-bottom leading-tight" {...header(c.key)} />
              ))}
            </tr>
          </thead>
          {groups.map((group, i) => (
            <tbody key={group[0]?.person.division} className="divide-y divide-line border-b border-line">
              {i > 0 && <DivisionGap columns={COLUMNS.length + 2} />}
              {group.map(({ person, total }) => (
                <tr key={person.personId}>
                  <td className="px-2 py-1.5 text-xs whitespace-nowrap text-muted">{person.division}</td>
                  <th scope="row" className="sticky left-0 z-10 bg-card px-2 py-1.5 text-left font-semibold">
                    <Link href={hrefOf(person.personId)} className="hover:text-accent hover:underline">
                      {person.name}
                    </Link>
                  </th>
                  {COLUMNS.map((c) => {
                    const value = c.value(total);
                    const tone = c.isAlert?.(total) ? "font-semibold text-danger" : value === 0 ? "text-muted" : "";
                    return (
                      <td key={c.title} className={`px-1 py-1.5 text-right whitespace-nowrap ${tone}`}>
                        {value}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </Card>
  );
}
