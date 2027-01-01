import { headers } from "next/headers";
import { Card } from "@/components/Card";
import { Tag } from "@/components/Tag";
import * as queries from "@/data/queries";
import type { Viewer } from "@/data/viewer";
import { findUnknownPins, type AttendanceDevice } from "@/domain/attendance";
import { shiftDate, todayInJakarta } from "@/domain/calendar";
import { formatDate, formatMinutes } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { DeviceDialog, ImportDialog, PullDialog } from "./DeviceDialogs";
import { PinDialog, type PersonOption } from "./PinDialog";

const RECENT_DAYS = 60;

async function siteUrl(): Promise<string> {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "";
  return `${list.get("x-forwarded-proto") ?? "http"}://${host}`;
}

const lastSeen = (device: AttendanceDevice): string =>
  device.lastSeenAt ? `Terakhir kirim ${new Date(device.lastSeenAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}` : "Belum pernah kirim data langsung";

export async function SetupTab({ viewer }: { viewer: Viewer }) {
  const today = todayInJakarta();
  const [devices, pins, hosts, staff, scans, url] = await Promise.all([
    queries.listDevices(viewer),
    queries.listPins(viewer),
    queries.listHosts(viewer),
    queries.listStaff(viewer),
    queries.listScans(viewer, shiftDate(today, -RECENT_DAYS), today),
    siteUrl(),
  ]);
  const unknown = findUnknownPins(scans, pins);
  const taken = new Set(pins.map((p) => p.personId));
  const everyone: PersonOption[] = [
    ...hosts.map((h) => ({ kind: "host" as const, personId: h.id, name: h.name, isActive: h.status === "AKTIF" })),
    ...staff.map((s) => ({ kind: "staff" as const, personId: s.id, name: s.name, isActive: s.status === "AKTIF" })),
  ];
  const free = everyone.filter((p) => p.isActive && !taken.has(p.personId));
  const nameOf = new Map(everyone.map((p) => [p.personId, p]));

  return (
    <>
      <Card title="Mesin" subtitle="Data bisa masuk otomatis dari mesin, ditarik per tanggal, atau ditempel dari file." action={<DeviceDialog />}>
        {devices.length === 0 && <p className="text-muted">Belum ada mesin.</p>}
        <ul className="divide-y divide-line">
          {devices.map((device) => (
            <li key={device.id} className="py-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <b className="font-semibold">{device.name}</b>
                <Tag value={device.status} />
                <span className="ml-auto flex gap-2">
                  <PullDialog device={device} today={today} />
                  <DeviceDialog device={device} />
                </span>
              </div>
              <p className="text-xs text-muted">
                Cloud ID {device.cloudId} · {lastSeen(device)}
              </p>
              <p className="mt-2 text-xs text-muted">Alamat webhook untuk diisi di Developer Fingerspot. Jangan dibagikan ke orang lain.</p>
              <code className="mt-1 block rounded-lg bg-page px-3 py-2 text-xs break-all select-all">{`${url}${ROUTES.fingerspotWebhook}/${device.webhookKey}`}</code>
            </li>
          ))}
        </ul>
      </Card>
      {unknown.length > 0 && (
        <Card title={`PIN belum dikenal (${unknown.length})`} subtitle="Ada yang scan, tapi belum tahu ini siapa.">
          <ul className="divide-y divide-line">
            {unknown.map(({ pin, scans: count, lastAt }) => (
              <li key={pin} className="flex items-center justify-between gap-3 py-2">
                <span>
                  <b className="font-semibold">PIN {pin}</b>
                  <span className="block text-xs text-muted">
                    {count} scan, terakhir {formatDate(lastAt.slice(0, 10))} {lastAt.slice(11)}
                  </span>
                </span>
                <div><PinDialog pin={pin} people={free} /></div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title={`Daftar PIN (${pins.length})`} subtitle="PIN adalah nomor user orang itu di mesin." action={<PinDialog people={free} />}>
        {pins.length === 0 && <p className="text-muted">Belum ada PIN.</p>}
        <ul className="divide-y divide-line">
          {pins
            .toSorted((a, b) => a.pin.localeCompare(b.pin, "id", { numeric: true }))
            .map((entry) => {
              const person = nameOf.get(entry.personId);
              return (
                <li key={entry.pin} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <b className="font-semibold">{person?.name}</b>
                    <span className="block text-xs text-muted">
                      PIN {entry.pin} · {entry.kind === "host" ? "Host" : "Karyawan"}
                      {entry.scheduleMin !== null && ` · Jadwal ${formatMinutes(entry.scheduleMin)}`}
                    </span>
                  </span>
                  <div><PinDialog pin={entry.pin} current={entry} people={person ? [person, ...free] : free} /></div>
                </li>
              );
            })}
        </ul>
      </Card>
      <Card title="Tempel dari file" subtitle="Untuk data lama, atau selama mesinnya belum tersambung." action={<ImportDialog />}>
        <p className="text-muted">Scan yang sudah ada otomatis dilewati, jadi aman ditempel ulang.</p>
      </Card>
    </>
  );
}
