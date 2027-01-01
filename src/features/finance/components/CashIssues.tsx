import Link from "next/link";
import { Card } from "@/components/Card";
import { checkCash, countCashIssues } from "@/domain/cash-check";
import { CASH_ISSUE_HINTS, CASH_ISSUE_LABELS, formatRupiah } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";
import type { SummaryData } from "../lib/load-summary";

/** Catatan yang perlu dibenahi supaya laporannya bisa dipercaya. Diperbaiki di Kas. */
export function CashIssues({ data }: { data: SummaryData }) {
  const { cash, categories, month } = data;
  const issues = checkCash(cash, categories);
  if (issues.size === 0) return null;
  return (
    <Card title="Perlu dicek" subtitle={`${issues.size} dari ${cash.length} catatan kas belum jelas. Klik untuk memperbaikinya di Kas.`}>
      <ul className="divide-y divide-line">
        {countCashIssues(cash, issues).map(({ issue, count, amount }) => (
          <li key={issue}>
            <Link href={hrefWith(ROUTES.cash, { month, check: issue })} className="group grid grid-cols-[1fr_auto] items-baseline gap-x-4 py-1.5 sm:grid-cols-[1fr_100px_120px]">
              <span className="min-w-0 lg:flex lg:items-baseline lg:gap-3">
                <span className="font-medium group-hover:text-accent lg:w-40 lg:shrink-0">{CASH_ISSUE_LABELS[issue]}</span>
                <span className="block text-xs text-muted">{CASH_ISSUE_HINTS[issue]}</span>
              </span>
              <span className="text-right whitespace-nowrap text-muted tabular-nums">{count} transaksi</span>
              <b className="text-right font-semibold whitespace-nowrap tabular-nums max-sm:col-span-2">{amount > 0 ? formatRupiah(amount) : "-"}</b>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
