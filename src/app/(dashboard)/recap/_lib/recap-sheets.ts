import { revenueRupiah } from "@/domain/finance";
import { buildRecap, coinsPerHour, recapTotals, sortRecap, type RecapTotals, type RecapView } from "@/domain/recap";
import type { LiveSession } from "@/domain/types";
import type { ExcelColumn, ExcelSheet, ExcelValue } from "@/lib/excel";

interface RecapSource {
  sessions: LiveSession[];
  rate: number | null;
  hostNames: Map<string, string>;
  usernames: Map<string, string>;
}

const VIEWS: { view: RecapView; name: string; first: ExcelColumn; present: string }[] = [
  { view: "host", name: "Per host", first: { title: "Host", kind: "text", width: 22 }, present: "Hadir" },
  { view: "account", name: "Per akun", first: { title: "Akun", kind: "text", width: 26 }, present: "Live" },
  { view: "day", name: "Per hari", first: { title: "Tanggal", kind: "date", width: 14 }, present: "Host hadir" },
];

/** Tiga sheet: per host, per akun, dan per hari. Angkanya sama dengan halaman Rekap. */
export function recapSheets({ sessions, rate, hostNames, usernames }: RecapSource): ExcelSheet[] {
  return VIEWS.map(({ view, name, first, present }) => {
    const label = (key: string) => {
      if (view === "day") return key;
      return view === "host" ? (hostNames.get(key) ?? "Tidak dikenal") : (usernames.get(key) ?? "Tanpa akun");
    };
    // Rekap akun tidak punya absen dan terlambat, karena itu milik host.
    const hasAttendance = view !== "account";
    const values = (row: RecapTotals): ExcelValue[] => [
      row.present,
      ...(hasAttendance ? [row.absent, row.lateMin] : []),
      row.durationMin,
      row.coins,
      coinsPerHour(row),
      row.usd,
      rate === null ? null : revenueRupiah(row.usd, rate),
    ];
    const attendance: ExcelColumn[] = [
      { title: "Absen", kind: "whole", width: 9 },
      { title: "Terlambat", kind: "duration", width: 11 },
    ];
    const rows = buildRecap(sessions, view);
    const sorted = view === "day" ? sortRecap(rows, "key", "asc", label) : sortRecap(rows, "coins", "desc", label);
    return {
      name,
      columns: [
        first,
        { title: present, kind: "whole", width: 11 },
        ...(hasAttendance ? attendance : []),
        { title: "Durasi", kind: "duration", width: 11 },
        { title: "Koin", kind: "whole", width: 13 },
        { title: "Koin per jam", kind: "whole", width: 13 },
        { title: "USD", kind: "decimal", width: 12 },
        { title: rate === null ? "Omzet (kurs kosong)" : "Omzet", kind: "rupiah", width: 20 },
      ],
      rows: sorted.map((row) => [label(row.key), ...values(row)]),
      footer: [["Total", ...values(recapTotals(rows))]],
    };
  });
}
