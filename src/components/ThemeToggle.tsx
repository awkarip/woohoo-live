"use client";

import { savePreference, THEME_COOKIE } from "@/lib/preferences";
import { Icon } from "./Icon";

/** Ikonnya dipilih CSS, jadi tidak perlu menunggu JavaScript tahu temanya. */
export function ThemeToggle() {
  const toggle = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    savePreference(THEME_COOKIE, next);
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Ganti mode terang atau gelap"
      title="Ganti mode terang atau gelap"
      className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-line bg-card text-muted hover:border-muted hover:text-accent"
    >
      <Icon name="moon" className="dark:hidden" />
      <Icon name="sun" className="hidden dark:block" />
    </button>
  );
}
