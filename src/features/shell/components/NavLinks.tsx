"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ROUTES } from "@/lib/routes";

const LINKS = [
  { href: ROUTES.overview, label: "Beranda" },
  { href: ROUTES.sessions, label: "Input Live" },
  { href: ROUTES.recap, label: "Rekap Live" },
  { href: ROUTES.cash, label: "Kas" },
  { href: ROUTES.roster, label: "Host & Akun" },
];

/** Bulan yang sedang dibuka ikut terbawa saat pindah halaman. */
export function NavLinks({ isOwner }: { isOwner: boolean }) {
  const pathname = usePathname();
  const month = useSearchParams().get("month");
  const links = isOwner ? [...LINKS, { href: ROUTES.settings, label: "Pengaturan" }] : LINKS;
  const query = month ? `?month=${encodeURIComponent(month)}` : "";

  return (
    <nav aria-label="Menu" className="flex gap-1 overflow-x-auto p-2 md:flex-col md:p-3">
      {links.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href + query}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-3 py-2.5 whitespace-nowrap ${active ? "bg-accent-soft font-semibold text-accent" : "font-medium hover:bg-page"}`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
