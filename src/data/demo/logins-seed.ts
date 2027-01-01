import { ROLE_LABELS, type Login } from "@/domain/access";
import type { Division, Staff } from "@/domain/staff";
import { ROLES, type Role } from "@/domain/types";

const DIVISION_OF: Partial<Record<Role, Division>> = { manager: "MANAGER", talent_manager: "TALENT MANAGER", production: "TIM PRODUKSI" };

/** Satu akun tim untuk tiap role, disambungkan ke karyawan pertama di divisinya. ID-nya sama dengan yang dipakai "Lihat sebagai". */
export const teamLogins = (staff: Staff[] = []): Login[] =>
  ROLES.map((role) => ({
    id: `demo-${role}`,
    name: `${ROLE_LABELS[role]} contoh`,
    role,
    status: "AKTIF",
    hostId: null,
    staffId: staff.find((s) => s.division !== null && s.division === DIVISION_OF[role])?.id ?? null,
  }));
