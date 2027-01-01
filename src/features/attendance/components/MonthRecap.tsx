import { ClosedMonthNotice } from "@/components/ClosedMonthNotice";
import { EmptyState } from "@/components/EmptyState";
import { SearchParam } from "@/components/SearchParam";
import { loadAttendance } from "@/data/load-attendance";
import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { can } from "@/domain/access";
import { buildRecap } from "@/domain/attendance-recap";
import { dateRange, daysInMonth, todayInJakarta } from "@/domain/calendar";
import { formatMonth } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readOption, readSearch, type RawParams } from "@/lib/search-params";
import { matchesName, sortPeople } from "../lib/group-people";
import { MonthGrid } from "./MonthGrid";
import { MONTH_SORTS, MonthTotals, sortValue, type Sorting } from "./MonthTotals";
import { PersonMonth } from "./PersonMonth";
import { RecapCards } from "./RecapCards";

/** `person` di URL kosong atau tidak dikenal berarti semua orang. */
export async function MonthRecap({ viewer, month, params }: { viewer: Viewer; month: string; params: RawParams }) {
  const [from, to] = [`${month}-01`, `${month}-${daysInMonth(month)}`];
  const [{ people, rows, absences }, isClosed] = await Promise.all([loadAttendance(viewer, from, to), queries.isMonthClosed(viewer, month)]);
  const dates = dateRange(from, to);
  const today = todayInJakarta();
  const { recaps, total } = buildRecap({ people, rows, absences, dates, today });
  const backHref = hrefWith(ROUTES.attendance, { tab: "month", month });
  const hrefOf = (id: string) => hrefWith(ROUTES.attendance, { tab: "month", month, person: id });
  const chosen = recaps.find((r) => r.person.personId === params.person);
  if (chosen) {
    return (
      <>
        {isClosed && <ClosedMonthNotice month={month} />}
        <PersonMonth recap={chosen} monthLabel={formatMonth(month)} backHref={backHref} today={today} canEdit={can(viewer.role, "live") && !isClosed} />
      </>
    );
  }
  if (rows.length === 0 && absences.length === 0) return <EmptyState title="Belum ada absensi di bulan ini." />;
  const query = readSearch(params);
  const sort = readOption(params, "sort", MONTH_SORTS, "position");
  const direction = readOption(params, "dir", ["asc", "desc"], "asc");
  const listed = recaps.filter((r) => matchesName(r.person.name, query)).map((r) => ({ ...r, name: r.person.name, division: r.person.division }));
  const groups = sortPeople(listed, sortValue(sort), direction);
  const sorting: Sorting = {
    sort,
    direction,
    hrefFor: (key) => hrefWith(ROUTES.attendance, { tab: "month", month, ...(query && { q: query }), sort: key, dir: key === sort && direction === "asc" ? "desc" : "asc" }),
  };
  return (
    <>
      <RecapCards total={total} />
      <SearchParam label="Cari nama" value={query} placeholder="Cari nama" suggestions={people.map((p) => p.name)} />
      {listed.length === 0 ? (
        <EmptyState title="Tidak ada nama yang cocok." />
      ) : (
        <>
          <MonthGrid groups={groups} dates={dates} hrefOf={hrefOf} sorting={sorting} />
          <MonthTotals groups={groups} hrefOf={hrefOf} sorting={sorting} />
        </>
      )}
    </>
  );
}
