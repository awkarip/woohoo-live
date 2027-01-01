import { Card } from "@/components/Card";
import type { ViolationGroup } from "@/domain/violation";
import { formatNumber, formatUsd } from "@/lib/format";

interface ViolationSummaryProps {
  title: string;
  groups: ViolationGroup[];
  label: (key: string) => string;
}

export function ViolationSummary({ title, groups, label }: ViolationSummaryProps) {
  return (
    <Card title={title}>
      <div className="overflow-x-auto">
        <table className="w-full tabular-nums">
          <thead className="border-b border-line text-right text-xs text-muted">
            <tr>
              <th className="p-2 text-left">Nama</th>
              <th className="p-2">Live kena</th>
              <th className="p-2">Berapa kali</th>
              <th className="p-2">USD berkurang</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-right">
            {groups.map((group) => (
              <tr key={group.key}>
                <td className="px-2 py-1.5 text-left font-semibold whitespace-nowrap">{label(group.key)}</td>
                <td className="px-2 py-1.5">{formatNumber(group.lives)}</td>
                <td className="px-2 py-1.5">{formatNumber(group.times)}</td>
                <td className="px-2 py-1.5">{formatUsd(group.lostUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
