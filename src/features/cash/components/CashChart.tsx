import { Card } from "@/components/Card";
import { DayChart, type DayPoint } from "@/components/DayChart";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { ShareChart } from "@/components/ShareChart";
import { dateRange, daysInMonth, monthOf, shiftMonth } from "@/domain/calendar";
import { runningTotals, topShares } from "@/domain/cash-chart";
import { sumCash } from "@/domain/finance";
import type { CashTransaction } from "@/domain/types";
import { formatMonth, formatRupiah } from "@/lib/format";
import { CASH_CHARTS, type CashChartKind, type CashViewData } from "../lib/cash-view";

const SLICES = 4;
const LINES = 4;
const HEIGHT = 210;
const MONTHS_BACK = [-5, -4, -3, -2, -1, 0];
const CHART_LABELS: Record<CashChartKind, string> = { daily: "Harian", running: "Akumulasi", share: "Porsi", months: "6 bulan" };

interface CashChartProps {
  kind: CashChartKind;
  type: "income" | "expense";
  month: string;
  today: string;
  view: CashViewData;
  /** Enam bulan terakhir untuk pilihan "6 bulan", selain itu boleh lebih pendek. */
  history: CashTransaction[];
}

/** Grafik kas dengan beberapa pilihan bentuk. Mengikuti saringan yang sedang aktif. Hanya untuk owner. */
export function CashChart({ kind, type, month, today, view, history }: CashChartProps) {
  const name = type === "income" ? "Uang masuk" : "Uang keluar";
  const subject = view.label || name;
  const empty = `Tidak ada ${name.toLowerCase()}`;
  const describe = (cash: CashTransaction[]): string[] => {
    const rows = view.breakdown(cash).slice(0, LINES);
    return rows.length > 0 ? rows.map((row) => `${row.name}: ${formatRupiah(row.current)}`) : [empty];
  };

  const dates = dateRange(`${month}-01`, `${month}-${daysInMonth(month)}`);
  const byDate = Map.groupBy(view.shown, (t) => t.date);
  const passed = dates.filter((date) => date <= today || byDate.has(date));
  const daily = passed.map((date) => sumCash(byDate.get(date) ?? [], type));

  const months = MONTHS_BACK.map((step) => shiftMonth(month, step));
  const byMonth = Map.groupBy(history.filter(view.matches), (t) => monthOf(t.date));

  const charts: Record<CashChartKind, () => { title: string; subtitle: string; content: React.ReactNode }> = {
    daily: () => {
      const points = passed.map((date, i): DayPoint => ({ value: daily[i] ?? 0, lines: describe(byDate.get(date) ?? []) }));
      const title = `${subject} per hari`;
      return { title, subtitle: `Totalnya ${formatRupiah(sumCash(view.shown, type))}. Sentuh batangnya untuk lihat rinciannya.`, content: <DayChart kind="bars" unit="rupiah" label={title} dates={dates} points={points} height={HEIGHT} /> };
    },
    running: () => {
      const points = runningTotals(daily).map((value, i): DayPoint => ({ value, lines: [`Terkumpul: ${formatRupiah(value)}`, `Hari ini: ${formatRupiah(daily[i] ?? 0)}`] }));
      const title = `${subject}, dijumlah dari tanggal 1`;
      return { title, subtitle: "Makin curam garisnya, makin besar uangnya di hari itu.", content: <DayChart kind="area" unit="rupiah" label={title} dates={dates} points={points} height={HEIGHT} /> };
    },
    share: () => {
      const rows = new Map(view.ranking.map((row) => [row.key, row]));
      const shares = topShares(view.ranking, SLICES).map((share) => ({ ...share, href: rows.get(share.key)?.href, isActive: rows.get(share.key)?.isActive }));
      const title = `Porsi ${name.toLowerCase()}`;
      return { title, subtitle: `Selama ${formatMonth(month)}. Klik namanya untuk menyaring transaksi.`, content: <ShareChart label={title} shares={shares} /> };
    },
    months: () => {
      const points = months.map((m): DayPoint => ({ value: sumCash(byMonth.get(m) ?? [], type), lines: [`Total: ${formatRupiah(sumCash(byMonth.get(m) ?? [], type))}`, ...describe(byMonth.get(m) ?? [])] }));
      const title = `${subject} enam bulan terakhir`;
      return { title, subtitle: "Sentuh batangnya untuk lihat rinciannya.", content: <DayChart kind="bars" unit="rupiah" label={title} dates={months} labels={months.map(formatMonth)} points={points} height={HEIGHT} /> };
    },
  };
  const { title, subtitle, content } = charts[kind]();
  const items = CASH_CHARTS.map((value) => ({ value, label: CHART_LABELS[value], href: view.chartHref(value) }));
  return (
    <Card title={title} subtitle={subtitle} action={<SegmentedLinks label="Bentuk grafik" items={items} active={kind} />}>
      {content}
    </Card>
  );
}
