import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";
import { REPORT_PHOTOS } from "@/domain/live-report";

/** Foto bukti laporan, hanya untuk tim. */
export async function showReportPhoto(_: Request, { params }: { params: Promise<{ id: string; kind: string }> }): Promise<Response> {
  const viewer = await requireAccess("live");
  const { id, kind } = await params;
  const known = REPORT_PHOTOS.find((p) => p.kind === kind);
  const photo = known && (await queries.getReportPhoto(viewer, id, known.kind));
  if (!photo) return new Response("Foto tidak ditemukan.", { status: 404 });
  return new Response(photo, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
