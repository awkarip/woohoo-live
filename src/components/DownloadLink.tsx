/** Memakai <a> biasa, karena <Link> akan mengambil file ini lebih dulu sebelum diklik. */
export function DownloadLink({ href }: { href: string }) {
  return (
    <a href={href} download className="inline-flex min-h-9 items-center rounded-lg border border-line px-3 font-semibold hover:border-muted">
      Unduh Excel
    </a>
  );
}
