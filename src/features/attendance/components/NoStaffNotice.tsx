import Link from "next/link";
import { ROUTES } from "@/lib/routes";
import { hrefWith } from "@/lib/search-params";

/** Hanya untuk owner, karena daftar karyawan tertutup untuk yang lain. */
export function NoStaffNotice() {
  return (
    <p className="text-muted">
      Baru ada Host. Manager, Talent Manager, dan Tim Produksi muncul setelah ditambah di{" "}
      <Link href={hrefWith(ROUTES.payroll, { tab: "staff" })} className="font-semibold text-accent hover:underline">
        Gaji, Karyawan
      </Link>
      .
    </p>
  );
}
