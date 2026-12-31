import Link from "next/link";
import type { SortDirection } from "@/lib/search-params";

interface SortHeaderProps {
  label: string;
  /** null = kolom ini tidak sedang dipakai untuk mengurutkan */
  direction: SortDirection | null;
  href: string;
  numeric?: boolean;
}

const ARROWS = { asc: "▲", desc: "▼", none: "↕" };
const ARIA_SORT = { asc: "ascending", desc: "descending", none: "none" } as const;

export function SortHeader({ label, direction, href, numeric }: SortHeaderProps) {
  const state = direction ?? "none";
  return (
    <th aria-sort={ARIA_SORT[state]} className={`px-2 py-2 whitespace-nowrap ${numeric ? "text-right" : "text-left"}`}>
      <Link href={href} scroll={false} className="inline-flex items-center gap-1.5 hover:text-ink">
        {label}
        <span aria-hidden className={`text-[10px] ${direction ? "text-accent" : "opacity-50"}`}>
          {ARROWS[state]}
        </span>
      </Link>
    </th>
  );
}
