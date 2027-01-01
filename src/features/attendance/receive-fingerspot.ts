import { receiveScans } from "@/data/queries";
import { readWebhook } from "@/lib/fingerspot";

const MAX_BODY = 20_000;
const reply = (status: number, message: string) => Response.json({ message }, { status });

/** Menerima satu scan dari mesin. Kiriman jenis lain dijawab 200 supaya tidak dikirim ulang terus. */
export async function receiveFingerspot(request: Request, { params }: { params: Promise<{ key: string }> }): Promise<Response> {
  const { key } = await params;
  const text = await request.text();
  if (text.length > MAX_BODY) return reply(413, "Terlalu besar.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reply(400, "Bukan JSON.");
  }
  const received = readWebhook(body);
  if (!received) return reply(200, "Dilewati.");
  const added = await receiveScans(key, received.cloudId, [received.scan]);
  return added === null ? reply(404, "Mesin tidak dikenal.") : reply(200, "Diterima.");
}
