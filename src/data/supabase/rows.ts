/** Bentuk baris dari Supabase. Isinya diperiksa dulu sebelum dipakai halaman. */
import { z } from "zod";
import type { SessionInput } from "@/domain/session-draft";
import { SESSION_STATUSES, type CashCategory, type CashTransaction, type Host, type LiveSession, type TiktokAccount } from "@/domain/types";
import type { LastSession } from "../source";

const activeStatus = z.enum(["AKTIF", "NONAKTIF", "PERLU KONFIRMASI"]);
const cashType = z.enum(["income", "expense"]);

export const HOST_COLUMNS = "id, code, name, type, status";
export const hostRow: z.ZodType<Host> = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  type: z.enum(["KONTRAK", "PROBATION", "TRAINING", "BELUM DIISI"]),
  status: activeStatus,
});

export const ACCOUNT_COLUMNS = "id, code, username, status";
export const accountRow: z.ZodType<TiktokAccount> = z.object({
  id: z.string(),
  code: z.string(),
  username: z.string(),
  status: activeStatus,
});

export const SESSION_COLUMNS =
  "id, code, session_date, host_id, status, schedule_min, check_in_min, note, " +
  "live_session_accounts(slot, account_id, duration_min, coins, usd, violation)";
export const sessionRow = z
  .object({
    id: z.string(),
    code: z.string(),
    session_date: z.string(),
    host_id: z.string(),
    status: z.enum(SESSION_STATUSES).nullable(),
    schedule_min: z.number().nullable(),
    check_in_min: z.number().nullable(),
    note: z.string(),
    live_session_accounts: z.array(
      z.object({
        slot: z.union([z.literal(1), z.literal(2)]),
        account_id: z.string().nullable(),
        duration_min: z.number().nullable(),
        coins: z.number(),
        usd: z.number(),
        violation: z.string(),
      }),
    ),
  })
  .transform(
    (row): LiveSession => ({
      id: row.id,
      code: row.code,
      date: row.session_date,
      hostId: row.host_id,
      status: row.status,
      scheduleMin: row.schedule_min,
      checkInMin: row.check_in_min,
      note: row.note,
      accounts: row.live_session_accounts
        .map((a) => ({
          slot: a.slot,
          accountId: a.account_id,
          durationMin: a.duration_min,
          coins: a.coins,
          usd: a.usd,
          violation: a.violation,
        }))
        .sort((a, b) => a.slot - b.slot),
    }),
  );

/** Bentuk yang diterima function save_live_sessions dan update_live_session. */
export const toSessionPayload = (session: SessionInput) => ({
  host_id: session.hostId,
  status: session.status,
  schedule_min: session.scheduleMin,
  check_in_min: session.checkInMin,
  note: session.note,
  accounts: session.accounts.map((a) => ({
    slot: a.slot,
    account_id: a.accountId,
    duration_min: a.durationMin,
    coins: a.coins,
    usd: a.usd,
    violation: a.violation,
  })),
});

export const lastSessionRow = z
  .object({ host_id: z.string(), account_id: z.string(), schedule_min: z.number().nullable() })
  .transform((row): [string, LastSession] => [
    row.host_id,
    { accountId: row.account_id, scheduleMin: row.schedule_min },
  ]);

export const CATEGORY_COLUMNS = "id, name, type, is_sensitive";
export const categoryRow = z
  .object({ id: z.string(), name: z.string(), type: cashType, is_sensitive: z.boolean() })
  .transform(
    (row): CashCategory => ({ id: row.id, name: row.name, type: row.type, isSensitive: row.is_sensitive }),
  );

export const CASH_COLUMNS = "id, code, transaction_date, description, category_id, type, qty, amount";
export const cashRow = z
  .object({
    id: z.string(),
    code: z.string(),
    transaction_date: z.string(),
    description: z.string(),
    category_id: z.string(),
    type: cashType,
    qty: z.number(),
    amount: z.number(),
  })
  .transform(
    (row): CashTransaction => ({
      id: row.id,
      code: row.code,
      date: row.transaction_date,
      description: row.description,
      categoryId: row.category_id,
      type: row.type,
      qty: row.qty,
      amount: row.amount,
    }),
  );
