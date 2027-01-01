import { revenueRupiah } from "@/domain/finance";
import { addPreviousCoins, buildRecap, coinsPerHour, recapTotals, sortRecap, type RecapTotals, type RecapView } from "@/domain/recap";
import type { LiveSession } from "@/domain/types";
import { listViolations, violationTotals } from "@/domain/violation";
import type { ExcelColumn, ExcelSheet, ExcelValue } from "@/lib/excel";
import { formatMonth } from "@/lib/format";

interface RecapSource {
  sessions: LiveSession[];
  previous: LiveSession[];
  previousMonth: string;
  rate: number | null;
  hostNames: Map<string, string>;
  usernames: Map<string, string>;
}

const VIEWS: { view: RecapView; name: string; first: ExcelColumn; present: string }[] = [
  { view: "host", name: "Per host", first: { title: "Host", kind: "text", width: 22 }, present: "Hadir" },
  { view: "account", name: "Per akun", first: { title: "Akun", kind: "text", width: 26 }, present: "Live" },
  { view: "day", name: "Per hari", first: { title: "Tanggal", kind: "date", width: 14 }, present: "Host hadir" },
];

/** Per host, per akun, per hari, dan pelanggaran. Angkanya sama dengan halaman Rekap. */
export const recapSheets = (source: RecapSource): ExcelSheet[] => [...totalSheets(source), violationSheet(source)];

function violationSheet({ sessions, hostNames, usernames }: RecapSource): ExcelSheet {
  const rows = listViolations(sessions);
  const totals = violationTotals(rows);
  return {
    name: "Pelanggaran",
    columns: [
      { title: "Tanggal", kind: "date", width: 14 },
      { title: "Host", kind: "text", width: 22 },
      { title: "Akun", kind: "text", width: 26 },
      { title: "Pelanggaran", kind: "text", width: 30 },
      { title: "Berapa kali", kind: "whole", width: 13 },
      { title: "Koin", kind: "whole", width: 13 },
      { title: "USD", kind: "decimal", width: 12 },
      { title: "USD berkurang", kind: "decimal", width: 16 },
    ],
    rows: rows.map((row) => [
      row.date,
      hostNames.get(row.hostId) ?? "Tidak dikenal",
      usernames.get(row.accountId ?? "") ?? "Tanpa akun",
      row.violation,
      row.times,
      row.coins,
      row.usd,
      row.lostUsd,
    ]),
    footer: [["Total", null, null, null, totals.times, null, null, totals.lostUsd]],
  };
}

function totalSheets({ sessions, previous, previousMonth, rate, hostNames, usernames }: RecapSource): ExcelSheet[] {
  return VIEWS.map(({ view, name, first, present }) => {
    const label = (key: string) => {
      if (view === "day") return key;
      return view === "host" ? (hostNames.get(key) ?? "Tidak dikenal") : (usernames.get(key) ?? "Tanpa akun");
    };
    // Rekap akun tidak punya kehadiran dan terlambat, karena itu milik host.
    const hasAttendance = view !== "account";
    const values = (row: RecapTotals): ExcelValue[] => [
      row.present,
      ...(hasAttendance ? [row.sick, row.leave, row.off, row.absent, row.lateMin] : []),
      row.durationMin,
      row.coins,
      ...(view === "day" ? [] : [row.previousCoins]),
      coinsPerHour(row),
      row.usd,
      rate === null ? null : revenueRupiah(row.usd, rate),
    ];
    const attendance: ExcelColumn[] = [
      { title: "Sakit", kind: "whole", width: 9 },
      { title: "Izin", kind: "whole", width: 9 },
      { title: "Libur", kind: "whole", width: 9 },
      { title: "Tanpa keterangan", kind: "whole", width: 18 },
      { title: "Terlambat", kind: "duration", width: 11 },
    ];
    const current = buildRecap(sessions, view);
    const rows = view === "day" || current.length === 0 ? current : addPreviousCoins(current, buildRecap(previous, view));
    const sorted = view === "day" ? sortRecap(rows, "key", "asc", label) : sortRecap(rows, "coins", "desc", label);
    return {
      name,
      columns: [
        first,
        { title: present, kind: "whole", width: 11 },
        ...(hasAttendance ? attendance : []),
        { title: "Durasi", kind: "duration", width: 11 },
        { title: "Koin", kind: "whole", width: 13 },
        ...(view === "day" ? [] : [{ title: `Koin ${formatMonth(previousMonth)}`, kind: "whole" as const, width: 15 }]),
        { title: "Koin per jam", kind: "whole", width: 13 },
        { title: "USD", kind: "decimal", width: 12 },
        { title: rate === null ? "Omzet (kurs kosong)" : "Omzet", kind: "rupiah", width: 20 },
      ],
      rows: sorted.map((row) => [label(row.key), ...values(row)]),
      footer: [["Total", ...values(recapTotals(rows))]],
    };
  });
}
