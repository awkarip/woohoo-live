import Link from "next/link";
import type { SortDirection } from "@/lib/search-params";
import { Icon } from "./Icon";

interface SortHeaderProps {
  label: string;
  /** null = kolom ini tidak sedang dipakai untuk mengurutkan */
  direction: SortDirection | null;
  href: string;
  numeric?: boolean;
  /** Untuk tabel yang kolomnya banyak: judul boleh turun baris, dan panahnya hanya muncul di kolom yang dipakai. */
  compact?: boolean;
  /** Menggantikan jarak bawaannya. */
  className?: string;
}

const ARIA_SORT = { asc: "ascending", desc: "descending", none: "none" } as const;

export function SortHeader({ label, direction, href, numeric, compact, className }: SortHeaderProps) {
  const state = direction ?? "none";
  return (
    <th aria-sort={ARIA_SORT[state]} className={`${className ?? "px-2 py-2"} ${compact ? "" : "whitespace-nowrap"} ${numeric ? "text-right" : "text-left"}`}>
      {/* Di kolom angka panahnya di kiri, supaya judulnya tetap sejajar dengan angkanya. */}
      <Link href={href} scroll={false} className={`group/sort inline-flex items-center gap-1 hover:underline ${numeric ? "flex-row-reverse" : ""}`}>
        {label}
        {(direction || !compact) && (
          <Icon
            name="chevron"
            className={`!size-3.5 ${direction === "asc" ? "rotate-180" : ""} ${!direction ? "opacity-0 group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60" : compact ? "" : "text-accent"}`}
          />
        )}
      </Link>
    </th>
  );
}
