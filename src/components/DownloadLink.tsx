import { BORDERED_BUTTON } from "@/components/styles";

/** Memakai <a> biasa, karena <Link> akan mengambil file ini lebih dulu sebelum diklik. */
export function DownloadLink({ href, label = "Unduh Excel" }: { href: string; label?: string }) {
  return (
    <a href={href} download className={BORDERED_BUTTON}>
      {label}
    </a>
  );
}
