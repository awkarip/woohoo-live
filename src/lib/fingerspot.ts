/** Format data Fingerspot. Dokumentasinya di https://developer.fingerspot.io/docs/en/ */
import { z } from "zod";
import { toScan, type Scan } from "@/domain/attendance";
import { shiftDate } from "@/domain/calendar";

const ENDPOINT = "https://developer.fingerspot.io/api/get_attlog";
/** Batas dari Fingerspot untuk satu permintaan. */
const DAYS_PER_REQUEST = 2;
const PARALLEL = 4;
const TIMEOUT = 20_000;

const pin = z.union([z.string(), z.number()]).transform(String);
const webhookBody = z.object({ type: z.literal("attlog"), cloud_id: z.string().max(64), data: z.object({ pin, scan: z.string() }) });
const attlogBody = z.object({ success: z.literal(true), data: z.array(z.object({ pin, scan_date: z.string() })) });

/** null kalau bukan kiriman scan yang bisa dibaca. Status masuk/pulang dan foto sengaja tidak diambil. */
export function readWebhook(body: unknown): { cloudId: string; scan: Scan } | null {
  const parsed = webhookBody.safeParse(body);
  if (!parsed.success) return null;
  const scan = toScan(parsed.data.data.pin, parsed.data.data.scan);
  return scan && { cloudId: parsed.data.cloud_id, scan };
}

/** Pesannya untuk pengguna. */
export class FingerspotError extends Error {}

async function fetchWindow(token: string, cloudId: string, from: string, to: string): Promise<Scan[]> {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ trans_id: crypto.randomUUID(), cloud_id: cloudId, start_date: from, end_date: to }),
    signal: AbortSignal.timeout(TIMEOUT),
    cache: "no-store",
  }).catch((error: unknown) => {
    console.error("Fingerspot tidak menjawab:", error);
    throw new FingerspotError("Fingerspot tidak menjawab. Coba lagi sebentar lagi.");
  });
  if (response.status === 401 || response.status === 403) throw new FingerspotError("Token Fingerspot ditolak. Periksa FINGERSPOT_API_TOKEN di server.");
  const parsed = attlogBody.safeParse(await response.json().catch(() => null));
  if (!response.ok || !parsed.success) {
    console.error(`Jawaban Fingerspot tidak dikenal, status ${response.status}.`);
    throw new FingerspotError("Fingerspot menolak permintaan ini. Periksa Cloud ID dan masa aktif API-nya.");
  }
  return parsed.data.data.flatMap((row) => toScan(row.pin, row.scan_date) ?? []);
}

export async function fetchScans(token: string, cloudId: string, from: string, to: string): Promise<Scan[]> {
  const starts: string[] = [];
  for (let date = from; date <= to; date = shiftDate(date, DAYS_PER_REQUEST)) starts.push(date);
  const scans: Scan[] = [];
  for (let i = 0; i < starts.length; i += PARALLEL) {
    const windows = starts.slice(i, i + PARALLEL).map((start) => {
      const end = shiftDate(start, DAYS_PER_REQUEST - 1);
      return fetchWindow(token, cloudId, start, end < to ? end : to);
    });
    scans.push(...(await Promise.all(windows)).flat());
  }
  return scans;
}
