import type { Metadata } from "next";
import { Card } from "@/components/Card";
import { DateParamInput } from "@/components/DateParamInput";
import { PageBody, PageHeader } from "@/components/PageHeader";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { todayInJakarta } from "@/domain/calendar";
import { EMPTY_DRAFT } from "@/domain/session-draft";
import { formatDate, formatMinutes } from "@/lib/format";
import { readDate } from "@/lib/search-params";
import type { AccountOption } from "./_components/EditSession";
import { SavedSessions } from "./_components/SavedSessions";
import { SessionForm } from "./_components/SessionForm";
import type { PendingHost } from "./_hooks/useSessionDrafts";

export const metadata: Metadata = { title: "Input Live" };

export default async function SessionsPage({ searchParams }: PageProps<"/sessions">) {
  const date = readDate(await searchParams, todayInJakarta());
  const viewer = await getViewer();
  const [sessions, hosts, accountList, lastSessions] = await Promise.all([
    queries.listSessionsByDate(viewer, date),
    queries.listHosts(viewer),
    queries.listAccounts(viewer),
    queries.getLastSessionByHost(viewer, date),
  ]);
  const accounts: AccountOption[] = accountList.map(({ id, username, status }) => ({ id, username, isActive: status !== "NONAKTIF" }));
  const usable = new Set(accounts.filter((a) => a.isActive).map((a) => a.id));

  const recorded = new Set(sessions.map((s) => s.hostId));
  const pending = hosts
    .filter((h) => h.status === "AKTIF" && !recorded.has(h.id))
    .map(({ id, name }): PendingHost => {
      const last = lastSessions.get(id);
      const scheduleMin = last?.scheduleMin ?? null;
      const initial = {
        ...EMPTY_DRAFT,
        account1: last && usable.has(last.accountId) ? last.accountId : "",
        schedule: scheduleMin === null ? "" : formatMinutes(scheduleMin),
      };
      return { id, name, scheduleMin, initial };
    });

  return (
    <>
      <PageHeader title="Input Live">
        <DateParamInput kind="date" value={date} />
      </PageHeader>
      <PageBody>
        <SessionForm
          key={date}
          date={date}
          hosts={pending}
          accounts={accounts}
          emptyMessage={hosts.length > 0 ? `Semua host aktif sudah tercatat untuk ${formatDate(date)}.` : "Belum ada host."}
        />
        {sessions.length > 0 && (
          <Card title={`Sudah tersimpan (${sessions.length})`}>
            <SavedSessions sessions={sessions} hostNames={new Map(hosts.map((h) => [h.id, h.name]))} accounts={accounts} />
          </Card>
        )}
      </PageBody>
    </>
  );
}
