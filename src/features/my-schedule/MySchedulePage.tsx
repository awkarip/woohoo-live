import { redirect } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { OwnSchedule } from "@/components/OwnSchedule";
import { PageBody, PageHeader } from "@/components/PageHeader";
import { loadOwnSchedule } from "@/data/load-own-schedule";
import * as queries from "@/data/queries";
import { getViewer } from "@/data/viewer";
import { can } from "@/domain/access";
import { todayInJakarta } from "@/domain/calendar";
import { ROUTES } from "@/lib/routes";
import { readDate, type RawParams } from "@/lib/search-params";

/** Halaman pertama setelah login. Owner tidak punya jadwal, jadi langsung ke Beranda. */
export async function MySchedulePage({ params }: { params: RawParams }) {
  const viewer = await getViewer();
  if (!can(viewer.role, "own")) redirect(ROUTES.overview);
  const schedule = await loadOwnSchedule(readDate(params, todayInJakarta()), (from, to) => queries.listStaffSchedule(viewer, from, to));
  return (
    <>
      <PageHeader title="Jadwal saya" />
      <PageBody>
        {schedule ? (
          <div className="max-w-xl space-y-4">
            <OwnSchedule {...schedule} path={ROUTES.mySchedule} />
          </div>
        ) : (
          <EmptyState title="Akunmu belum disambungkan ke data karyawan.">Minta owner memilih namamu di Pengaturan, Akun &amp; role.</EmptyState>
        )}
      </PageBody>
    </>
  );
}
