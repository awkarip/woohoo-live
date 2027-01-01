import { Card } from "@/components/Card";
import { hasPrevious, RankBars, type RankRow } from "@/components/RankBars";
import { formatPeriod } from "@/lib/compare";

interface RankCardProps {
  title: string;
  rows: RankRow[];
  range: { from: string; to: string };
  total?: number;
}

export function RankCard({ title, rows, range, total }: RankCardProps) {
  if (rows.length === 0) return null;
  return (
    <Card title={title} subtitle={hasPrevious(rows) ? `Klik untuk menyaring. Garis hitam: ${formatPeriod(range)}` : "Klik untuk menyaring."}>
      <RankBars rows={rows} total={total} />
    </Card>
  );
}
