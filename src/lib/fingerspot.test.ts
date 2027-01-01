import { afterEach, expect, it, vi } from "vitest";
import { FingerspotError, fetchScans, readWebhook } from "./fingerspot";

afterEach(() => vi.unstubAllGlobals());

it("membaca kiriman webhook tanpa mengambil foto", () => {
  const data = { pin: "5", scan: "2026-11-03 08:05", verify: "4", status_scan: "0", photo_url: "https://example.com/a.jpg" };
  expect(readWebhook({ type: "attlog", cloud_id: "C1", data })).toEqual({ cloudId: "C1", scan: { pin: "5", at: "2026-11-03 08:05" } });
  expect(readWebhook({ type: "get_userinfo", cloud_id: "C1", data })).toBeNull();
  expect(readWebhook({ type: "attlog", cloud_id: "C1", data: { pin: "5", scan: "rusak" } })).toBeNull();
});

it("menarik data per dua hari", async () => {
  const windows: string[] = [];
  vi.stubGlobal("fetch", async (_: string, init: { body: string }) => {
    const { start_date, end_date } = JSON.parse(init.body) as Record<string, string>;
    windows.push(`${start_date} ${end_date}`);
    return Response.json({ success: true, trans_id: "1", data: [{ pin: "5", scan_date: `${start_date} 08:05:29`, verify: 4 }] });
  });
  const scans = await fetchScans("token", "C1", "2026-11-01", "2026-11-05");
  expect(windows).toEqual(["2026-11-01 2026-11-02", "2026-11-03 2026-11-04", "2026-11-05 2026-11-05"]);
  expect(scans).toHaveLength(3);
});

it("token yang ditolak menjadi pesan yang jelas", async () => {
  vi.stubGlobal("fetch", async () => new Response("", { status: 401 }));
  await expect(fetchScans("salah", "C1", "2026-11-01", "2026-11-01")).rejects.toThrow(FingerspotError);
});
