import * as queries from "@/data/queries";
import { requireAccess } from "@/data/viewer";

/** Foto nota. Sumber data hanya memberi foto dari transaksi yang boleh dilihat pengguna. */
export async function showReceipt(_: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const viewer = await requireAccess("cash");
  const photo = await queries.getReceipt(viewer, (await params).id);
  if (!photo) return new Response("Nota tidak ditemukan.", { status: 404 });
  return new Response(photo, {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
