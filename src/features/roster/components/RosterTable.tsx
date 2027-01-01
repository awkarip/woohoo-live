import { SortHeader } from "@/components/SortHeader";
import { Tag } from "@/components/Tag";
import { formatLabel } from "@/lib/format";
import type { SortDirection } from "@/lib/search-params";
import { RosterDialog } from "./RosterDialog";

export interface RosterRow {
  id: string;
  code: string;
  name: string;
  type: string;
  status: string;
  note: string;
}

export type RosterSortKey = "name" | "type" | "status";

interface RosterTableProps {
  rows: RosterRow[];
  kind: "host" | "account";
  sort: RosterSortKey;
  direction: SortDirection;
  hrefFor: (key: RosterSortKey, direction: SortDirection) => string;
}

export function RosterTable({ rows, kind, sort, direction, hrefFor }: RosterTableProps) {
  const showType = kind === "host";
  const header = (key: RosterSortKey, label: string) => (
    <SortHeader
      label={label}
      direction={key === sort ? direction : null}
      href={hrefFor(key, key === sort && direction === "asc" ? "desc" : "asc")}
    />
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-b border-line text-left text-xs text-muted">
          <tr>
            <th className="p-2 max-sm:hidden">Kode</th>
            {header("name", showType ? "Nama" : "Username")}
            {showType && header("type", "Tipe")}
            {header("status", "Status")}
            <th className="p-2">
              <span className="sr-only">Ubah</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="p-2 text-muted max-sm:hidden">{row.code}</td>
              <td className="p-2">
                <b>{row.name}</b>
                {row.note && <span className="ml-2 text-xs text-muted max-sm:ml-0 max-sm:block">{row.note}</span>}
              </td>
              {showType && <td className="p-2">{formatLabel(row.type)}</td>}
              <td className="p-2">
                <Tag value={row.status} />
              </td>
              <td className="p-2 text-right">
                <RosterDialog kind={kind} row={row} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
