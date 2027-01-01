import { Card } from "@/components/Card";
import { KpiGrid } from "@/components/KpiGrid";
import { SearchParam } from "@/components/SearchParam";
import { SortHeader } from "@/components/SortHeader";
import { NUMBER_CELL } from "@/components/styles";
import { Tag } from "@/components/Tag";
import { scheduleOn, type AttendancePerson, type AttendanceRow, type AbsentDay } from "@/domain/attendance";
import { dayStatus } from "@/domain/attendance-recap";
import { formatDate, formatLabel, formatMinutes, formatMinutesOrDash } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith, type SortDirection } from "@/lib/search-params";
import { matchesName, sortPeople } from "../lib/group-people";
import { CorrectionDialog } from "./CorrectionDialog";
import { DivisionGap } from "./DivisionGap";

const HIDE_SMALL = "max-sm:hidden";
/** Posisi yang pertama, jadi itu urutan bawaannya. */
const COLUMNS = [
  { key: "position", label: "Posisi", className: `px-2 py-2 ${HIDE_SMALL}` },
  { key: "name", label: "Nama", className: "px-1 py-2 sm:px-2" },
  { key: "schedule", label: "Jadwal", numeric: true, className: `px-1 py-2 sm:px-2 ${HIDE_SMALL}` },
  { key: "in", label: "Masuk", numeric: true, className: "px-1 py-2 sm:px-2" },
  { key: "out", label: "Pulang", numeric: true, className: "px-1 py-2 sm:px-2" },
  { key: "worked", label: "Lama", numeric: true, className: "px-1 py-2 sm:px-2 max-lg:hidden" },
  { key: "late", label: "Telat", numeric: true, className: `px-1 py-2 sm:px-2 ${HIDE_SMALL}` },
  { key: "status", label: "Status", numeric: true, className: `px-1 py-2 sm:px-2 ${HIDE_SMALL}` },
] as const;
export type DaySort = (typeof COLUMNS)[number]["key"];
export const DAY_SORTS = COLUMNS.map((c) => c.key);

interface DayTableProps {
  date: string;
  people: AttendancePerson[];
  rows: AttendanceRow[];
  absences: AbsentDay[];
  canEdit: boolean;
  query: string;
  sort: DaySort;
  direction: SortDirection;
}

export function DayTable({ date, people, rows, absences, canEdit, query, sort, direction }: DayTableProps) {
  const rowOf = new Map(rows.map((r) => [r.personId, r]));
  const missedIds = new Set(absences.filter((a) => a.status === "TIDAK MASUK").map((a) => a.personId));
  const hasPins = people.some((p) => p.pin !== null);
  const late = rows.filter((r) => r.lateMin > 0);
  const needsCheck = rows.filter((r) => r.status === "PERLU DICEK");
  const statusOf = (person: AttendancePerson) => dayStatus(person, date, rowOf.get(person.personId), missedIds.has(person.personId)) ?? "BELUM SCAN";
  const valueOf: Record<DaySort, ((person: AttendancePerson) => string | number | null) | null> = {
    position: null,
    name: (p) => p.name,
    schedule: (p) => scheduleOn(p, date)?.startMin ?? null,
    in: (p) => rowOf.get(p.personId)?.inMin ?? null,
    out: (p) => rowOf.get(p.personId)?.outMin ?? null,
    worked: (p) => rowOf.get(p.personId)?.workedMin ?? null,
    late: (p) => rowOf.get(p.personId)?.lateMin || null,
    status: (p) => formatLabel(statusOf(p)),
  };
  const groups = sortPeople(people.filter((p) => matchesName(p.name, query)), valueOf[sort], direction);
  const hrefFor = (key: DaySort) => hrefWith(ROUTES.attendance, { tab: "day", date, ...(query && { q: query }), sort: key, dir: key === sort && direction === "asc" ? "desc" : "asc" });
  return (
    <>
      <KpiGrid
        cards={[
          { title: "Hadir", value: String(rows.length), note: `dari ${people.length} orang` },
          { title: "Terlambat", value: String(late.length), note: "Dibanding jadwalnya" },
          { title: "Tidak hadir", value: String(absences.length), note: missedIds.size > 0 ? `${missedIds.size} belum ada keterangan` : "Semua ada keterangannya" },
          { title: "Perlu dicek", value: String(needsCheck.length), note: "Lupa scan, atau jamnya janggal" },
        ]}
      />
      <Card title={formatDate(date)} subtitle={`Tidak hadir tidak otomatis memotong gaji. Isi keterangannya lewat Ubah.${hasPins ? "" : " Belum ada yang punya PIN mesin."}`} action={<SearchParam label="Cari nama" value={query} placeholder="Cari nama" suggestions={people.map((p) => p.name)} />}>
        {people.length === 0 && <p className="py-4 text-center text-muted">Belum ada host atau karyawan.</p>}
        {people.length > 0 && groups.every((g) => g.length === 0) && <p className="py-4 text-center text-muted">Tidak ada nama yang cocok.</p>}
        {groups.some((g) => g.length > 0) && (
          <div className="relative overflow-x-auto">
            <table className="w-full tabular-nums">
              <thead className="border-b border-line text-xs text-muted">
                <tr>
                  {COLUMNS.map((c) => (
                    <SortHeader key={c.key} label={c.label} numeric={"numeric" in c} className={c.className} compact direction={c.key === sort ? direction : null} href={hrefFor(c.key)} />
                  ))}
                  {canEdit && (
                    <th className={NUMBER_CELL}>
                      <span className="sr-only">Ubah</span>
                    </th>
                  )}
                </tr>
              </thead>
              {groups.map((group, i) => (
                <tbody key={group[0]?.division} className="divide-y divide-line border-b border-line">
                  {i > 0 && <DivisionGap columns={9} />}
                  {group.map((person) => {
                    const row = rowOf.get(person.personId);
                    const status = statusOf(person);
                    const schedule = scheduleOn(person, date);
                    return (
                      <tr key={person.personId}>
                        <td className="px-2 py-2 text-xs whitespace-nowrap text-muted max-sm:hidden">{person.division}</td>
                        <td className="px-1 py-2 sm:px-2">
                          <b className="font-semibold">{person.name}</b>
                          <span className="ml-1.5 text-xs text-muted sm:hidden">{person.division}</span>
                          {hasPins && <span className="ml-1.5 text-xs whitespace-nowrap text-muted">{person.pin === null ? "Belum ada PIN" : `PIN ${person.pin}`}</span>}
                          {row?.correction && <span className="block text-xs text-warn">Dikoreksi: {row.correction}</span>}
                          <span className="mt-1 block sm:hidden">
                            <Tag value={status} />
                            {row && row.lateMin > 0 && <span className="ml-2 text-xs text-danger">Telat {row.lateMin} menit</span>}
                          </span>
                        </td>
                        <td className={`${NUMBER_CELL} max-sm:hidden`}>{schedule ? [schedule.startMin, schedule.endMin].flatMap((m) => (m === null ? [] : [formatMinutes(m)])).join("-") : "-"}</td>
                        <td className={NUMBER_CELL}>{formatMinutesOrDash(row?.inMin)}</td>
                        <td className={NUMBER_CELL}>{formatMinutesOrDash(row?.outMin)}</td>
                        <td className={`${NUMBER_CELL} max-lg:hidden`}>{formatMinutesOrDash(row?.workedMin)}</td>
                        <td className={`${NUMBER_CELL} max-sm:hidden ${row?.lateMin ? "font-semibold text-danger" : ""}`}>{row?.lateMin ? `${row.lateMin} menit` : "-"}</td>
                        <td className={`${NUMBER_CELL} max-sm:hidden`}>
                          <Tag value={status} />
                        </td>
                        {canEdit && (
                          <td className={NUMBER_CELL}>
                            <CorrectionDialog person={person} date={date} row={row} />
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
