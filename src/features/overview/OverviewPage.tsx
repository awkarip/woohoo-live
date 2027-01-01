import { redirect } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { PeriodControls } from "@/components/PeriodControls";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { can } from "@/domain/access";
import { monthOf, todayInJakarta } from "@/domain/calendar";
import { canSeeFinance } from "@/domain/finance";
import { coinMoves, hostMovers, topByCoins } from "@/domain/overview";
import { formatPeriod } from "@/lib/compare";
import { periodLinks, periodParams, readPeriod } from "@/lib/period-links";
import { ROUTES } from "@/lib/routes";
import { hrefWith, readOption, type RawParams } from "@/lib/search-params";
import { CoinCard } from "./components/CoinCard";
import { KpiCards } from "./components/KpiCards";
import { MoneyCards } from "./components/MoneyCards";
import { MoversCard } from "./components/MoversCard";
import { TodayCard } from "./components/TodayCard";
import { TodoCard } from "./components/TodoCard";
import { TopList } from "./components/TopList";
import { loadOverview } from "./lib/load-overview";
import { loadToday } from "./lib/load-today";
import { loadTodos } from "./lib/load-todos";

const TOP_LIMIT = 6;
const MOVER_LIMIT = 4;

export async function OverviewPage({ params }: { params: RawParams }) {
  const viewer = await getViewer();
  // Yang tidak punya Beranda dibawa ke halaman awalnya.
  if (!can(viewer.role, "live")) redirect(ROUTES.mySchedule);
  const today = todayInJakarta();
  const period = readPeriod(params, await queries.getLatestMonth(viewer), today);
  const top = readOption(params, "top", ["host", "account"], "host");
  const month = monthOf(period.to);
  const showFinance = canSeeFinance(viewer.role);

  const [overview, board, categories, hosts, accounts, rate] = await Promise.all([
    loadOverview(viewer, period, today),
    loadToday(viewer, today),
    queries.listCashCategories(viewer),
    queries.listHosts(viewer),
    queries.listAccounts(viewer),
    monthOf(period.from) === month ? queries.getRate(viewer, month) : null,
  ]);
  const todos = await loadTodos(viewer, overview, today);
  const hostNames = new Map(hosts.map((h) => [h.id, h.name]));
  const usernames = new Map(accounts.map((a) => [a.id, a.username]));
  const active = new Set(hosts.filter((h) => h.status !== "NONAKTIF").map((h) => h.id));
  const hostName = (id: string) => hostNames.get(id) ?? "Tidak dikenal";
  const links = periodLinks(ROUTES.overview, period, today, { top });
  const topHref = (value: string) => hrefWith(ROUTES.overview, { ...periodParams(period), top: value });
  const than = formatPeriod(overview.comparison);

  return (
    <>
      <PageHeader title="Beranda">
        <PeriodControls period={period} links={links} />
      </PageHeader>
      <PageBody>
        <KpiCards overview={overview} rate={rate} showFinance={showFinance} />
        <div className="grid gap-5 lg:grid-cols-2">
          <TodayCard today={board} />
          <TodoCard todos={todos} />
        </div>
        {showFinance && <MoneyCards overview={overview} categories={categories} expenseHref={hrefWith(ROUTES.financeExpense, periodParams(period))} />}
        {overview.trend.every((p) => p.coins === 0) ? (
          <EmptyState title="Belum ada data live di periode ini." />
        ) : (
          <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
            <CoinCard overview={overview} href={hrefWith(ROUTES.recap, { view: "day", month })} hostName={hostName} />
            <TopList
              rows={topByCoins(overview, top, TOP_LIMIT)}
              label={top === "host" ? hostName : (key) => usernames.get(key) ?? "Tanpa akun"}
              movesOf={coinMoves(overview.sessions, top, period.kind === "day" ? [] : overview.trend)}
              tabs={[
                { value: "host", label: "Host", href: topHref("host") },
                { value: "account", label: "Akun", href: topHref("account") },
              ]}
              activeTab={top}
              period={than}
              href={hrefWith(ROUTES.recap, { view: top, month })}
            />
          </div>
        )}
        <MoversCard movers={hostMovers(overview, (id) => active.has(id), MOVER_LIMIT)} hostName={hostName} period={than} weekHref={period.kind === "week" ? null : links.kindHref("week")} />
      </PageBody>
    </>
  );
}
