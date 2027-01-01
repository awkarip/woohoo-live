import Link from "next/link";
import { Card } from "@/components/Card";
import { SortHeader } from "@/components/SortHeader";
import type { PersonRecap } from "@/domain/attendance-recap";
import { formatWeekday } from "@/lib/format";
import { describeDay, recapCode, RECAP_LEGEND, screenTone } from "../lib/recap-code";
import { DivisionGap } from "./DivisionGap";
import type { Sorting } from "./MonthTotals";

const LINE = "border-l border-grid";

interface MonthGridProps {
  groups: PersonRecap[][];
  dates: string[];
  hrefOf: (personId: string) => string;
  sorting: Sorting;
}

/** Satu baris per orang dan satu kotak per tanggal. */
export function MonthGrid({ groups, dates, hrefOf, sorting: { sort, direction, hrefFor } }: MonthGridProps) {
  const header = (key: string) => ({ compact: true, direction: key === sort ? direction : null, href: hrefFor(key) });
  return (
    <Card title="Per tanggal" subtitle="Klik namanya untuk melihat jam masuk dan pulang tiap hari.">
      <ul className="mb-3 flex flex-wrap gap-1.5 text-xs font-semibold">
        {RECAP_LEGEND.map(({ code, label, ...tone }) => (
          <li key={code} style={screenTone({ code, label, ...tone })} className="rounded border border-line px-2 py-0.5">
            <b className="mr-1.5">{code}</b>
            {label}
          </li>
        ))}
      </ul>
      <div className="relative overflow-x-auto border border-grid">
        <table className="w-full border-collapse text-center text-xs">
          <thead className="bg-[#5d5d66] text-white">
            <tr>
              <SortHeader label="Posisi" className="px-2 py-1" {...header("position")} />
              <SortHeader label="Nama" className="sticky left-0 z-10 bg-[#5d5d66] px-2 py-1" {...header("name")} />
              {dates.map((date) => (
                <th key={date} className={`${LINE} min-w-[19px] py-1 text-[11px]`}>
                  <span className="block font-medium">{formatWeekday(date).slice(0, 1)}</span>
                  {Number(date.slice(8))}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((group, i) => (
            <tbody key={group[0]?.person.division}>
              {i > 0 && <DivisionGap columns={dates.length + 2} isDark />}
              {group.map(({ person, days }) => (
                <tr key={person.personId} className="h-6 border-t border-grid">
                  <td className="px-2 whitespace-nowrap text-muted">{person.division}</td>
                  <th scope="row" className="sticky left-0 z-10 max-w-28 truncate bg-card px-2 text-left text-[13px] font-semibold">
                    <Link href={hrefOf(person.personId)} className="hover:text-accent hover:underline">
                      {person.name}
                    </Link>
                  </th>
                  {days.map((day) => {
                    const code = recapCode(day);
                    return (
                      <td key={day.date} title={describeDay(day)} style={code ? screenTone(code) : undefined} className={`${LINE} text-[11px] font-semibold`}>
                        {code?.code}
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
