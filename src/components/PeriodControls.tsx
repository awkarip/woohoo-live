import Link from "next/link";
import { DateParamInput } from "@/components/DateParamInput";
import { Icon } from "@/components/Icon";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { monthOf } from "@/domain/calendar";
import { PERIODS, type Period } from "@/domain/period";
import type { PeriodLinks } from "@/lib/period-links";

const LABELS = { day: "Hari", week: "7 hari", month: "Bulan", custom: "Custom" } as const;
const ARROW = "inline-flex size-9 items-center justify-center rounded-lg border border-line bg-card hover:border-muted";

export function PeriodControls({ period, links }: { period: Period; links: PeriodLinks }) {
  const { kind, from, to } = period;
  return (
    <>
      <SegmentedLinks label="Periode" active={kind} items={PERIODS.map((value) => ({ value, label: LABELS[value], href: links.kindHref(value) }))} />
      {kind === "custom" ? (
        <span className="flex items-center gap-1.5">
          <DateParamInput kind="date" param="from" label="Dari tanggal" value={from} />
          <span className="text-muted">-</span>
          <DateParamInput kind="date" param="to" label="Sampai tanggal" value={to} />
        </span>
      ) : (
        <span className="flex items-center gap-1">
          <Link href={links.moveHref(-1)} scroll={false} aria-label="Periode sebelumnya" className={ARROW}>
            <Icon name="chevron" className="!size-4 rotate-90" />
          </Link>
          {kind === "month" ? <DateParamInput kind="month" value={monthOf(from)} /> : <DateParamInput kind="date" label={kind === "week" ? "7 hari sampai tanggal" : "Tanggal"} value={to} />}
          <Link href={links.moveHref(1)} scroll={false} aria-label="Periode berikutnya" className={ARROW}>
            <Icon name="chevron" className="!size-4 -rotate-90" />
          </Link>
        </span>
      )}
    </>
  );
}
