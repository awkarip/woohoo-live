"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/components/Icon";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { Role } from "@/domain/types";
import { APP_NAME } from "@/lib/app-name";
import { findActive, navFor } from "@/lib/navigation";
import { savePreference, SIDEBAR_COOKIE } from "@/lib/preferences";
import { NavGroup } from "./NavGroup";

interface SidebarProps {
  agencyName: string;
  role: Role;
  startCollapsed: boolean;
  /** Nama pengguna dan tombol keluar. */
  account: React.ReactNode;
}

/** Di laptop selalu terlihat dan bisa diciutkan jadi ikon. Di HP dibuka dengan tombol menu. */
export function Sidebar({ agencyName, role, startCollapsed, account }: SidebarProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  const sections = navFor(role);
  const active = findActive(sections, pathname, params);
  const location = `${pathname}?${params}`;

  const [isCollapsed, setCollapsed] = useState(startCollapsed);
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [openKey, setOpenKey] = useState(active?.section.key ?? "");
  const [seen, setSeen] = useState(location);
  // Setelah pindah halaman: buka grupnya, tutup menu di HP.
  if (seen !== location) {
    setSeen(location);
    setOpenKey(active?.section.key ?? "");
    setDrawerOpen(false);
  }

  useEffect(() => {
    if (!isDrawerOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isDrawerOpen]);

  const collapse = (next: boolean) => {
    setCollapsed(next);
    savePreference(SIDEBAR_COOKIE, next ? "collapsed" : "open");
  };
  const toggle = (key: string) => {
    // Ikon saja tidak punya tempat untuk submenu, jadi menunya dilebarkan dulu.
    if (isCollapsed) collapse(false);
    setOpenKey(openKey === key && !isCollapsed ? "" : key);
  };

  return (
    <>
      <div className="sticky top-0 z-30 flex h-14 items-center gap-2.5 border-b border-line bg-card px-4 md:hidden print:hidden">
        <button type="button" aria-label="Buka menu" aria-expanded={isDrawerOpen} onClick={() => setDrawerOpen(true)} className="-ml-2 grid size-10 cursor-pointer place-items-center">
          <Icon name="menu" />
        </button>
        <b className="min-w-0 flex-1 truncate">{APP_NAME}</b>
        <ThemeToggle />
      </div>
      {isDrawerOpen && <div aria-hidden onClick={() => setDrawerOpen(false)} className="fixed inset-0 z-40 bg-black/50 md:hidden" />}
      <aside
        className={`z-50 flex flex-col border-r border-line bg-card transition-[width,translate] duration-200 max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:w-72 md:sticky md:top-0 md:h-screen md:shrink-0 print:hidden ${isDrawerOpen ? "" : "max-md:invisible max-md:-translate-x-full"} ${isCollapsed ? "md:w-[68px]" : "md:w-60"}`}
      >
        <div className="flex min-h-[72px] shrink-0 items-center gap-2.5 px-4">
          <BrandMark />
          <span className={`min-w-0 flex-1 leading-tight font-bold ${isCollapsed ? "md:hidden" : ""}`}>
            <span className="block truncate">{APP_NAME}</span>
            <small className="block text-xs font-normal text-muted">{agencyName}</small>
          </span>
          <button type="button" aria-label="Tutup menu" onClick={() => setDrawerOpen(false)} className="grid size-10 cursor-pointer place-items-center md:hidden">
            <Icon name="close" />
          </button>
        </div>
        <nav aria-label="Menu" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 py-1">
          {sections.map((section) => (
            <NavGroup
              key={section.key}
              section={section}
              activeItem={active?.section.key === section.key ? active.item : null}
              isOpen={openKey === section.key}
              isCollapsed={isCollapsed}
              params={params}
              onToggle={() => toggle(section.key)}
            />
          ))}
        </nav>
        <div className="shrink-0 space-y-1 p-3">
          <button
            type="button"
            onClick={() => collapse(!isCollapsed)}
            title={isCollapsed ? "Lebarkan menu" : undefined}
            aria-label={isCollapsed ? "Lebarkan menu" : undefined}
            className="flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-xl px-3 font-semibold text-muted hover:text-ink max-md:hidden"
          >
            <Icon name="collapse" className={isCollapsed ? "rotate-180" : ""} />
            {!isCollapsed && "Ciutkan menu"}
          </button>
          <div className={isCollapsed ? "md:hidden" : ""}>{account}</div>
        </div>
      </aside>
    </>
  );
}
