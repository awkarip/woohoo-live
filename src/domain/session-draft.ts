/** Isian form Input Live: teks yang diketik pengguna, sebelum diperiksa. */
import { formatMinutes, formatNumber } from "@/lib/format";
import { parseClock, parseDecimal, parseDuration, parseWhole, type Parsed } from "./parse-input";
import { usdProblem, validateSession } from "./session";
import { SESSION_STATUSES, type LiveSession, type SessionAccount } from "./types";

export const DRAFT_FIELDS = [
  "status",
  "schedule",
  "checkIn",
  "account1",
  "duration1",
  "coins1",
  "violation1",
  "usd1",
  "account2",
  "duration2",
  "coins2",
  "violation2",
  "usd2",
  "note",
] as const;
export type DraftField = (typeof DRAFT_FIELDS)[number];
export type SessionDraft = Record<DraftField, string>;
export type DraftErrors = Partial<Record<DraftField, string>>;

/** Isi satu sesi tanpa tanggal dan kodenya. */
export type SessionInput = Pick<LiveSession, "hostId" | "status" | "scheduleMin" | "checkInMin" | "note" | "accounts">;
export type DraftResult = { ok: true; value: SessionInput } | { ok: false; errors: DraftErrors };

export const EMPTY_DRAFT: SessionDraft = {
  status: "",
  schedule: "",
  checkIn: "",
  account1: "",
  duration1: "",
  coins1: "",
  violation1: "",
  usd1: "",
  account2: "",
  duration2: "",
  coins2: "",
  violation2: "",
  usd2: "",
  note: "",
};

const RESULT_FIELDS = ["duration", "coins", "violation", "usd"] as const;
export const SECOND_ACCOUNT_FIELDS = ["account2", ...RESULT_FIELDS.map((f) => `${f}2` as const)] as const;
/** Mengisi salah satu kolom ini berarti host hadir. */
export const ATTENDANCE_FIELDS: readonly DraftField[] = [
  "checkIn",
  ...RESULT_FIELDS.map((f) => `${f}1` as const),
  ...SECOND_ACCOUNT_FIELDS,
];

export function parseDraft(hostId: string, draft: SessionDraft): DraftResult {
  const errors: DraftErrors = {};
  /** Membaca satu kolom. `required` adalah pesan kalau kosong. */
  const read = (field: DraftField, parse: (text: string) => Parsed, invalid: string, required?: string) => {
    const parsed = parse(draft[field]);
    if (!parsed.ok) errors[field] = invalid;
    else if (parsed.value === null && required) errors[field] = required;
    return parsed.ok ? parsed.value : null;
  };

  const status = SESSION_STATUSES.find((s) => s === draft.status) ?? null;
  if (!status) errors.status = "pilih status";
  const scheduleMin = read("schedule", parseClock, "jadwal harus seperti 6:10");
  const base = { hostId, status, scheduleMin, note: draft.note.trim() };

  if (status !== "HADIR") {
    // Akun tetap dicatat walau tidak hadir, supaya tetap terisi otomatis di hari berikutnya.
    const accounts = draft.account1 ? [{ ...NO_RESULT, slot: 1 as const, accountId: draft.account1 }] : [];
    return finish({ ...base, checkInMin: null, accounts }, errors);
  }

  const readAccount = (slot: 1 | 2): SessionAccount => {
    const label = slot === 2 ? " akun 2" : "";
    if (!draft[`account${slot}`]) errors[`account${slot}`] = slot === 2 ? "pilih akun 2" : "pilih akun";
    const usd = read(`usd${slot}`, parseDecimal, `USD${label} harus angka, contoh 13,67`) ?? 0;
    if (Math.abs(usd * 100 - Math.round(usd * 100)) > 1e-6) {
      errors[`usd${slot}`] = `USD${label} paling banyak 2 angka di belakang koma`;
    }
    return {
      slot,
      accountId: draft[`account${slot}`] || null,
      durationMin: read(`duration${slot}`, parseDuration, `durasi${label} harus seperti 8:05`, `isi durasi${label}`),
      coins: read(`coins${slot}`, parseWhole, `koin${label} harus bilangan bulat`, `isi koin${label}`) ?? 0,
      usd,
      violation: draft[`violation${slot}`].trim(),
    };
  };
  const checkInMin = read("checkIn", parseClock, "jam masuk harus seperti 6:10", "isi jam masuk");
  const accounts = [readAccount(1)];
  if (hasSecondAccount(draft)) accounts.push(readAccount(2));
  if (draft.account2 && draft.account1 === draft.account2) errors.account2 = "akun 2 tidak boleh sama dengan akun 1";
  for (const slot of [1, 2] as const) {
    if (accounts[slot - 1]?.durationMin === 0) errors[`duration${slot}`] = "durasi tidak boleh 0";
  }
  return finish({ ...base, checkInMin, accounts }, errors);
}

const NO_RESULT = { durationMin: null, coins: 0, usd: 0, violation: "" };

/** Aturan yang tidak terkait satu kolom, seperti batas angka, diperiksa validateSession. */
function finish(value: SessionInput, errors: DraftErrors): DraftResult {
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const [problem] = validateSession({ ...value, id: "", code: "", date: "2000-01-01", review: null });
  if (!problem) return { ok: true, value };
  const slot = problem.includes("akun 2") ? 2 : 1;
  const field = problem.includes("koin") ? `coins${slot}` as const : problem.includes("USD") ? `usd${slot}` as const : "status";
  return { ok: false, errors: { [field]: problem } };
}

export const hasSecondAccount = (draft: SessionDraft): boolean =>
  SECOND_ACCOUNT_FIELDS.some((field) => draft[field].trim() !== "");

/** Peringatan USD janggal selagi mengetik. Menunggu koin dan USD dua-duanya terisi. */
export function draftUsdWarnings(draft: SessionDraft): string[] {
  return ([1, 2] as const).flatMap((slot) => {
    const coins = parseWhole(draft[`coins${slot}`]);
    const usd = parseDecimal(draft[`usd${slot}`]);
    if (!coins.ok || !usd.ok || coins.value === null || usd.value === null) return [];
    return usdProblem({ coins: coins.value, usd: usd.value, violation: draft[`violation${slot}`] }) ?? [];
  });
}

/** Pesan pertama menurut urutan kolom di form. */
export const firstDraftError = (errors: DraftErrors): string | undefined =>
  DRAFT_FIELDS.map((field) => errors[field]).find(Boolean);

/** Kebalikan dari parseDraft, untuk mengisi form ubah. */
export function sessionToDraft(session: LiveSession): SessionDraft {
  const time = (minutes: number | null) => (minutes === null ? "" : formatMinutes(minutes));
  const draft: SessionDraft = {
    ...EMPTY_DRAFT,
    status: session.status ?? "",
    schedule: time(session.scheduleMin),
    checkIn: time(session.checkInMin),
    note: session.note,
  };
  for (const { slot, ...account } of session.accounts) {
    const hasResult = account.durationMin !== null || account.coins > 0;
    draft[`account${slot}`] = account.accountId ?? "";
    draft[`duration${slot}`] = time(account.durationMin);
    draft[`coins${slot}`] = hasResult ? formatNumber(account.coins) : "";
    draft[`usd${slot}`] = account.usd ? String(account.usd).replace(".", ",") : "";
    draft[`violation${slot}`] = account.violation;
  }
  return draft;
}
