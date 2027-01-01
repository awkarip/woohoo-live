/** Laporan yang dikirim host setelah live, dan cara memasukkannya ke Input Live. */
import { formatMinutes } from "@/lib/format";
import { dateRange, DAY } from "./calendar";
import { parseClock, parseDecimal, parseDuration, parseWhole, type Parsed } from "./parse-input";
import { fail, hasTwoDecimals } from "./parse-result";
import { NORMAL_SHARE } from "./session";
import type { SessionInput } from "./session-draft";
import type { LiveSession, SessionAccount } from "./types";

/** SS yang wajib dikirim. */
export const REPORT_PHOTOS = [
  { kind: "viewership", label: "SS Viewership" },
  { kind: "rewards_top", label: "SS Rewards bagian atas" },
  { kind: "rewards_bottom", label: "SS Rewards bagian bawah" },
] as const;
export type PhotoKind = (typeof REPORT_PHOTOS)[number]["kind"];

export const REPORT_STATUS_LABELS = { pending: "PERLU DICEK", approved: "DISETUJUI", rejected: "DITOLAK" } as const;
export type ReportStatus = keyof typeof REPORT_STATUS_LABELS;

/** Laporan paling lama yang masih bisa dikirim. Sama dengan submit_live_report di database. */
export const REPORT_MAX_DAYS = 7;

export interface ReportInput {
  date: string;
  accountId: string;
  startMin: number;
  durationMin: number;
  peakViewers: number;
  diamonds: number;
  usd: number;
  rewardPct: number;
  newFollowers: number;
  /** Kosong berarti tidak ada pelanggaran. */
  violation: string;
  note: string;
}

export interface LiveReport extends ReportInput {
  id: string;
  hostId: string;
  status: ReportStatus;
  /** Alasan kalau ditolak. */
  reviewNote: string;
  /** Sesi yang angkanya diisi dari laporan ini. */
  sessionId: string | null;
}

export const REPORT_FIELDS = [
  "date", "accountId", "start", "duration", "peakViewers", "diamonds", "usd", "rewardPct", "newFollowers", "hasViolation", "violation", "note",
] as const;
export type ReportForm = Record<(typeof REPORT_FIELDS)[number], string>;

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const MAX_COUNT = 1e8;

/** `today` dan `nowMin` dalam waktu Jakarta. */
export function parseReport(form: ReportForm, today: string, nowMin: number): Result<ReportInput> {
  let problem = "";
  const read = (text: string, parse: (text: string) => Parsed, max: number, message: string): number => {
    const parsed = parse(text);
    if (parsed.ok && parsed.value !== null && parsed.value <= max) return parsed.value;
    problem ||= message;
    return 0;
  };
  if (!form.date || form.date > today || dateRange(form.date, today).length > REPORT_MAX_DAYS + 1) {
    return fail(`Laporan hanya bisa untuk ${REPORT_MAX_DAYS} hari terakhir.`);
  }
  if (!form.accountId) return fail("Pilih akun yang dipakai live.");
  const value: ReportInput = {
    date: form.date,
    accountId: form.accountId,
    startMin: read(form.start, parseClock, 1439, "Jam mulai harus seperti 11:50."),
    durationMin: read(form.duration, parseDuration, 1440, "Durasi harus seperti 3:25, artinya 3 jam 25 menit."),
    peakViewers: read(form.peakViewers, parseWhole, MAX_COUNT, "Penonton puncak harus angka, contoh 175."),
    diamonds: read(form.diamonds, parseWhole, MAX_COUNT, "Diamonds harus angka bulat, contoh 3.420."),
    usd: read(form.usd, parseDecimal, 1e6, "USD harus angka, contoh 13,67."),
    rewardPct: read(form.rewardPct, parseDecimal, 100, "Persentase rewards harus 0 sampai 100, contoh 40."),
    newFollowers: read(form.newFollowers, parseWhole, MAX_COUNT, "Follower baru harus angka, contoh 25."),
    violation: form.hasViolation === "yes" ? form.violation.trim() : "",
    note: form.note.trim(),
  };
  if (problem) return fail(problem);
  if (value.durationMin === 0) return fail("Durasi tidak boleh 0.");
  if (!hasTwoDecimals(value.usd) || !hasTwoDecimals(value.rewardPct)) return fail("USD dan persentase paling banyak 2 angka di belakang koma.");
  if (value.date === today && value.startMin > nowMin) return fail("Jam mulai belum lewat. Kalau live-nya mulai kemarin, ganti tanggalnya.");
  if (form.hasViolation !== "yes" && form.hasViolation !== "no") return fail("Pilih ada pelanggaran atau tidak.");
  if (form.hasViolation === "yes" && !value.violation) return fail("Tulis pelanggarannya apa.");
  if (value.violation.length > 200 || value.note.length > 300) return fail("Keterangannya terlalu panjang.");
  return { ok: true, value };
}

/** Menit sejak tanggal laporan itu, supaya live lewat tengah malam tetap bisa dibandingkan. */
const startOf = ({ date, startMin }: ReportInput) => (Date.parse(`${date}T00:00:00Z`) / 60_000) + startMin;

/** Laporan lain milik host yang sama yang jamnya bertabrakan. */
export function findOverlaps(report: LiveReport, others: LiveReport[]): LiveReport[] {
  const start = startOf(report);
  return others.filter((other) => {
    if (other.id === report.id || other.hostId !== report.hostId || other.status === "rejected") return false;
    return startOf(other) < start + report.durationMin && start < startOf(other) + other.durationMin;
  });
}

/** Jam live, contoh `23:45-2:10`. */
export const reportHours = ({ startMin, durationMin }: Pick<ReportInput, "startMin" | "durationMin">): string =>
  `${formatMinutes(startMin)}-${formatMinutes((startMin + durationMin) % DAY)}`;

/**
 * Yang terjadi di Input Live kalau laporan disetujui.
 * `new`: sesi diisi dari laporan. `add`: ditambahkan ke laporan lain di hari yang sama.
 * `keep`: sesinya sudah diketik manual, jadi tidak diubah supaya tidak terhitung dua kali.
 */
export type ReportEffect = "new" | "add" | "keep";
export const reportEffect = (session: LiveSession | undefined, applied: number): ReportEffect =>
  session?.status !== "HADIR" ? "new" : applied > 0 ? "add" : "keep";

interface Times {
  scheduleMin: number | null;
  checkInMin: number | null;
}

/** Persen rewards yang turun ikut dicatat, supaya USD-nya tidak dianggap janggal di Input Live. */
const violationText = ({ violation, rewardPct }: ReportInput): string =>
  violation && rewardPct < NORMAL_SHARE && !violation.includes("%") ? `${violation} (${String(rewardPct).replace(".", ",")}%)` : violation;

/** Sesi setelah laporan dimasukkan. Di hari yang sama, akun yang sama dijumlahkan dan akun lain menjadi akun 2. */
export function applyReport(report: LiveReport, session: LiveSession | undefined, applied: number, times: Times): Result<SessionInput | null> {
  const effect = reportEffect(session, applied);
  if (effect === "keep") return { ok: true, value: null };
  const added = { accountId: report.accountId, durationMin: report.durationMin, coins: report.diamonds, usd: report.usd, violation: violationText(report) };
  if (effect === "new" || !session) {
    if (times.checkInMin === null) return fail("Isi jam masuk.");
    const value = { hostId: report.hostId, status: "HADIR" as const, ...times, note: report.note, accounts: [{ slot: 1 as const, ...added }] };
    return { ok: true, value };
  }

  const same = session.accounts.find((a) => a.accountId === report.accountId);
  if (!same && session.accounts.length > 1) return fail("Hari itu sudah ada dua akun. Masukkan laporan ini langsung di Input Live.");
  const merge = (a: SessionAccount): SessionAccount => ({
    ...a,
    durationMin: (a.durationMin ?? 0) + added.durationMin,
    coins: a.coins + added.coins,
    usd: Math.round((a.usd + added.usd) * 100) / 100,
    violation: [a.violation, added.violation].filter(Boolean).join(" + "),
  });
  const accounts = same ? session.accounts.map((a) => (a === same ? merge(a) : a)) : [...session.accounts, { slot: 2 as const, ...added }];
  if (accounts.reduce((total, a) => total + (a.durationMin ?? 0), 0) > DAY) return fail("Jumlah durasi hari itu lebih dari 24 jam. Periksa lagi laporannya.");
  const { hostId, status, scheduleMin, checkInMin } = session;
  const note = [session.note, report.note].filter(Boolean).join(" + ");
  return { ok: true, value: { hostId, status, scheduleMin, checkInMin, note, accounts } };
}
