import { ClosedMonthNotice } from "@/components/ClosedMonthNotice";
import { DateParamInput } from "@/components/DateParamInput";
import { DownloadLink } from "@/components/DownloadLink";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { loadAttendance } from "@/data/load-attendance";
import * as queries from "@/data/queries";
import { getViewer, type Viewer } from "@/data/viewer";
import { can } from "@/domain/access";
import { monthOf, todayInJakarta } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import { pageTitle } from "@/lib/navigation";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readDate, readMonth, readOption, readSearch, type RawParams } from "@/lib/search-params";
import { DAY_SORTS, DayTable } from "./components/DayTable";
import { MonthRecap } from "./components/MonthRecap";
import { NoStaffNotice } from "./components/NoStaffNotice";
import { SetupTab } from "./components/SetupTab";

export async function AttendancePage({ params }: { params: RawParams }) {
  const viewer = await getViewer();
  const isOwner = canSeeFinance(viewer.role);
  const tab = readOption<"day" | "month" | "setup">(params, "tab", isOwner ? ["day", "month", "setup"] : ["day", "month"], "day");
  const date = readDate(params, todayInJakarta());
  const month = readMonth(params, monthOf(date));
  return (
    <>
      <PageHeader {...pageTitle("attendance", tab)}>
        {tab === "day" && <DateParamInput kind="date" value={date} />}
        {tab === "month" && <DateParamInput kind="month" value={month} />}
        {tab === "month" && <DownloadLink href={hrefWith(ROUTES.attendanceExport, { month })} />}
      </PageHeader>
      <PageBody>
        {tab === "day" && <Day viewer={viewer} date={date} params={params} />}
        {tab === "month" && <MonthRecap viewer={viewer} month={month} params={params} />}
        {tab === "setup" && <SetupTab viewer={viewer} />}
      </PageBody>
    </>
  );
}

async function Day({ viewer, date, params }: { viewer: Viewer; date: string; params: RawParams }) {
  const [{ people, rows, absences }, isClosed] = await Promise.all([
    loadAttendance(viewer, date, date),
    queries.isMonthClosed(viewer, monthOf(date)),
  ]);
  return (
    <>
      {isClosed && <ClosedMonthNotice month={monthOf(date)} />}
      <DayTable date={date} people={people} rows={rows} absences={absences} canEdit={can(viewer.role, "live") && !isClosed && date <= todayInJakarta()} query={readSearch(params)} sort={readOption(params, "sort", DAY_SORTS, "position")} direction={readOption(params, "dir", ["asc", "desc"], "asc")} />
      {canSeeFinance(viewer.role) && people.every((p) => p.kind === "host") && <NoStaffNotice />}
    </>
  );
}
