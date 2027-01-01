import { notFound } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { PageBody } from "@/components/PageHeader";
import { RulesDialog } from "@/components/RulesDialog";
import { loadAttendance } from "@/data/load-attendance";
import { loadTypedSalaries } from "@/data/load-typed-salaries";
import * as queries from "@/data/queries";
import { getViewer, type Viewer } from "@/data/viewer";
import { summarizeAttendance } from "@/domain/attendance";
import { daysInMonth } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import { longLates } from "@/domain/payroll";
import { readMonth, readOption, type RawParams } from "@/lib/search-params";
import { LongLateCard } from "./components/LongLateCard";
import { PayrollList } from "./components/PayrollList";
import { ListHeader, SlipPage } from "./components/PayrollShell";
import { PayslipInputDialog } from "./components/PayslipInputDialog";
import { StaffList } from "./components/StaffList";
import { StaffPayslipDialog } from "./components/StaffPayslipDialog";
import { TypedSalaryNotice } from "./components/TypedSalaryNotice";
import { loadPayroll, loadStaffPayroll } from "./lib/load-payroll";
import { hostSlip, staffSlip } from "./lib/slip";
import { AgentPayroll, CreatorPayroll } from "./PartnerPayroll";

export async function PayrollPage({ params }: { params: RawParams }) {
  const viewer = await getViewer();
  if (!canSeeFinance(viewer.role)) notFound();
  const month = readMonth(params, await queries.getLatestMonth(viewer));
  const tab = readOption(params, "tab", ["host", "staff", "creator", "agent"], "host");
  if (tab === "staff") return <StaffPayroll viewer={viewer} month={month} staffId={params.staff} />;
  if (tab === "creator") return <CreatorPayroll viewer={viewer} month={month} personId={params.creator} />;
  if (tab === "agent") return <AgentPayroll viewer={viewer} month={month} personId={params.agent} />;
  return <HostPayroll viewer={viewer} month={month} hostId={params.host} />;
}

async function HostPayroll({ viewer, month, hostId }: { viewer: Viewer; month: string; hostId: RawParams[string] }) {
  const [{ rules, rows, sessions }, typed] = await Promise.all([loadPayroll(viewer, month), loadTypedSalaries(viewer, month)]);
  const selected = rows.find((r) => r.host.id === hostId);
  if (selected) return <SlipPage viewer={viewer} month={month} slip={hostSlip(selected)} inputDialog={!selected.paid && <PayslipInputDialog row={selected} month={month} />} />;
  return (
    <>
      <ListHeader tab="host" month={month}>
        {rules && <RulesDialog rules={rules} />}
      </ListHeader>
      <PageBody>
        {rows.some((r) => !r.paid) && <TypedSalaryNotice month={month} typed={typed} />}
        {!rules && (
          <EmptyState title="Isi aturan gaji dulu, supaya gaji host bisa dihitung.">
            <RulesDialog rules={null} />
          </EmptyState>
        )}
        {rules && rows.length === 0 && <EmptyState title="Belum ada data live di bulan ini." />}
        {rows.length > 0 && <PayrollList rows={rows} month={month} />}
        {rules && <LongLateCard lates={longLates(rows, sessions, rules)} />}
      </PageBody>
    </>
  );
}

async function StaffPayroll({ viewer, month, staffId }: { viewer: Viewer; month: string; staffId: RawParams[string] }) {
  const [{ rows, inactive }, typed] = await Promise.all([loadStaffPayroll(viewer, month), loadTypedSalaries(viewer, month)]);
  const selected = rows.find((r) => r.staff.id === staffId);
  if (selected) {
    const { rows: days } = await loadAttendance(viewer, `${month}-01`, `${month}-${daysInMonth(month)}`);
    const attendance = summarizeAttendance(days.filter((d) => d.personId === selected.staff.id));
    const inputDialog = !selected.paid && <StaffPayslipDialog row={selected} month={month} attendance={attendance} />;
    return <SlipPage viewer={viewer} month={month} slip={staffSlip(selected)} inputDialog={inputDialog} />;
  }
  return (
    <>
      <ListHeader tab="staff" month={month} />
      <PageBody>
        {rows.some((r) => !r.paid) && <TypedSalaryNotice month={month} typed={typed} />}
        <StaffList rows={rows} inactive={inactive} month={month} />
      </PageBody>
    </>
  );
}
