"use client";

import { ROLE_LABELS } from "@/domain/access";
import { ROLES, type Role } from "@/domain/types";
import { DEMO_ROLE_COOKIE, savePreference } from "@/lib/preferences";
import { ROUTES } from "@/lib/routes";

/** Hanya di mode contoh, untuk mencoba tampilan tiap role tanpa login. */
export function DemoRoleSwitch({ active }: { active: Role | "host" }) {
  const change = (next: string) => {
    if (next !== "host") savePreference(DEMO_ROLE_COOKIE, next);
    // Halaman dimuat penuh, supaya tidak ada isi role sebelumnya yang tertinggal.
    window.location.assign(next === "host" ? ROUTES.report : ROUTES.mySchedule);
  };
  return (
    <label className="whitespace-nowrap">
      Lihat sebagai{" "}
      <select value={active} onChange={(event) => change(event.target.value)} className="cursor-pointer rounded border border-warn-line bg-transparent px-1 py-0.5 font-semibold">
        {[...ROLES, "host" as const].map((role) => (
          <option key={role} value={role} className="bg-card text-ink">
            {ROLE_LABELS[role]}
          </option>
        ))}
      </select>
    </label>
  );
}
