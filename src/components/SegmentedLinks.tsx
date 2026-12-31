import Link from "next/link";

export interface Segment {
  value: string;
  label: string;
  href: string;
}

interface SegmentedLinksProps {
  label: string;
  items: Segment[];
  active: string;
}

/** Pilihan yang disimpan di URL, jadi tetap sama setelah halaman dimuat ulang. */
export function SegmentedLinks({ label, items, active }: SegmentedLinksProps) {
  return (
    <nav aria-label={label} className="inline-flex rounded-lg bg-[#f0f0f3] p-0.5">
      {items.map((item) => {
        const isActive = item.value === active;
        return (
          <Link
            key={item.value}
            href={item.href}
            scroll={false}
            aria-current={isActive ? "true" : undefined}
            className={`rounded-md px-3 py-1.5 whitespace-nowrap ${isActive ? "bg-card font-semibold shadow-sm" : "font-medium text-muted hover:text-ink"}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
