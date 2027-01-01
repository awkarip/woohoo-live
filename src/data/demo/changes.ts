/** Meniru audit log database: isi sebelum dan sesudah tiap penyimpanan dibandingkan. */
import type { ChangeData } from "@/domain/change-log";
import type { DataSource } from "../source";
import type { Viewer } from "../viewer";
import type { DemoAgency } from "./seed";
import { agencyOf } from "./store";

const WRITES = /^(save|add|pay|update|review|close|reopen|create|submit)/;

/** Nama kolomnya disamakan dengan database, supaya tampilannya cukup dibuat sekali. */
const toColumns = (item: object): ChangeData =>
  Object.fromEntries(Object.entries(item).map(([key, value]) => [key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), value]));

type Row = [table: string, key: string, data: ChangeData];

function rowsOf(agency: DemoAgency): Row[] {
  const withId = (table: string, items: { id: string }[]): Row[] => items.map((item) => [table, item.id, toColumns(item)]);
  const slips = [...agency.payslips, ...agency.staffPayslips].map(({ input, paid, cashIds, ...slip }): Row => {
    const row = toColumns({ ...slip, ...input, cashIds, paidOn: paid?.date ?? null });
    return ["payslips", `${String(row.host_id ?? row.staff_id)} ${slip.month}`, row];
  });
  const perDay = (table: string, items: { personId: string; kind: string; date: string }[]): Row[] =>
    items.map(({ personId, kind, ...item }) => [table, `${personId} ${item.date}`, { ...toColumns(item), [`${kind}_id`]: personId }]);
  return [
    ["agencies", agency.id, { name: agency.name }],
    ["agency_settings", agency.id, { ...agency.company, shifts: agency.company.shifts.map(toColumns) }],
    ...withId("hosts", agency.hosts),
    ...withId("tiktok_accounts", agency.accounts),
    ...withId("cash_categories", agency.categories),
    ...withId("cash_transactions", agency.cash),
    ...withId("wallets", agency.wallets),
    ...withId("wallet_transfers", agency.transfers),
    ...withId("debts", agency.debts),
    ...withId("staff", agency.staff),
    ...withId("investors", agency.investors),
    ...withId("agents", agency.agents),
    ...withId("creators", agency.creators),
    ...withId("members", agency.logins),
    ...agency.sessions.flatMap(({ accounts, ...session }): Row[] => [
      ["live_sessions", session.id, toColumns({ ...session, review: null })],
      ...accounts.map((a): Row => ["live_session_accounts", `${session.id} ${a.slot}`, { ...toColumns(a), session_id: session.id }]),
    ]),
    ...agency.sessions.flatMap((s): Row[] => (s.review ? [["session_reviews", s.id, { ...s.review, session_id: s.id }]] : [])),
    ...slips,
    ...perDay("attendance_schedules", agency.attendance.schedules.map(({ plan, ...s }) => ({ ...s, startMin: plan?.startMin ?? null }))),
    ...perDay("attendance_corrections", agency.attendance.corrections),
    ...Object.entries(agency.rates).map(([month, rate]): Row => ["exchange_rates", month, { month, usd_rate: rate }]),
    ...agency.closings.map(({ month }): Row => ["monthly_closings", month, { month, closed_at: month }]),
    ["monthly_closings", "opening", { month: agency.opening?.month, opening_balance: agency.opening?.amount ?? null }],
    ["payroll_rules", "rules", { rules: agency.payrollRules }],
    ["bonus_rules", "rules", { rules: agency.bonusRules }],
  ];
}

interface Saved {
  text: string;
  table: string;
}
const snapshot = (agency: DemoAgency): Map<string, Saved> => new Map(rowsOf(agency).map(([table, key, data]) => [`${table} ${key}`, { table, text: JSON.stringify(data) }]));

function record(agency: DemoAgency, actorId: string | null, old: Map<string, Saved>): void {
  const now = snapshot(agency);
  const at = new Date().toISOString();
  const read = (saved: Saved | undefined) => (saved ? (JSON.parse(saved.text) as ChangeData) : null);
  for (const key of new Set([...old.keys(), ...now.keys()])) {
    const [before, after] = [old.get(key), now.get(key)];
    if (before?.text === after?.text) continue;
    const action = !before ? "INSERT" : after ? "UPDATE" : "DELETE";
    agency.changes.push({ id: agency.changes.length + 1, at, actorId, table: (after ?? before)?.table ?? "", action, before: read(before), after: read(after) });
  }
}

/** Setiap cara menyimpan di `source` ikut tercatat, termasuk yang ditambahkan nanti. */
export function withChangeLog(source: DataSource): DataSource {
  return new Proxy(source, {
    get(target, key) {
      const method: unknown = Reflect.get(target, key);
      if (typeof method !== "function" || !WRITES.test(String(key))) return method;
      return async (...args: unknown[]): Promise<unknown> => {
        const viewer = args[0] as Viewer;
        const agency = agencyOf(viewer);
        const old = snapshot(agency);
        const result: unknown = await method.apply(target, args);
        record(agency, "userId" in viewer ? viewer.userId : null, old);
        return result;
      };
    },
  });
}
