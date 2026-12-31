import Link from "next/link";

interface PaginationProps {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}

const LINK_CLASS = "rounded-lg border border-line px-3 py-1.5 font-semibold hover:border-muted";

export function Pagination({ page, pageCount, hrefFor }: PaginationProps) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Halaman" className="mt-4 flex items-center justify-end gap-3">
      {page > 1 && (
        <Link href={hrefFor(page - 1)} className={LINK_CLASS}>
          Sebelumnya
        </Link>
      )}
      <span className="text-muted">
        Halaman {page} dari {pageCount}
      </span>
      {page < pageCount && (
        <Link href={hrefFor(page + 1)} className={LINK_CLASS}>
          Berikutnya
        </Link>
      )}
    </nav>
  );
}
