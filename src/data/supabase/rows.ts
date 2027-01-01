/** Bentuk baris dari Supabase. Isinya diperiksa dulu sebelum dipakai halaman. */
import { z } from "zod";
import { monthOf } from "@/domain/calendar";
import type { DebtInput } from "@/domain/finance-input";
import type { PayoutTotal } from "@/domain/payout";
import type { SessionInput } from "@/domain/session-draft";
import {
  DEBT_KINDS,
  PAYOUT_KINDS,
  SESSION_STATUSES,
  WALLET_TYPES,
  type CashCategory,
  type CashTransaction,
  type Debt,
  type Host,
  type LiveSession,
  type TiktokAccount,
  type Wallet,
  type WalletTransfer,
} from "@/domain/types";
import type { LastSession } from "../source";

const activeStatus = z.enum(["AKTIF", "NONAKTIF", "PERLU KONFIRMASI"]);
const cashType = z.enum(["income", "expense"]);

export const HOST_COLUMNS = "id, code, name, type, status, note";
export const hostRow: z.ZodType<Host> = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  type: z.enum(["KONTRAK", "PROBATION", "TRAINING", "BELUM DIISI"]),
  status: activeStatus,
  note: z.string(),
});

export const ACCOUNT_COLUMNS = "id, code, username, status, note";
export const accountRow: z.ZodType<TiktokAccount> = z.object({
  id: z.string(),
  code: z.string(),
  username: z.string(),
  status: activeStatus,
  note: z.string(),
});

export const SESSION_COLUMNS =
  "id, code, session_date, host_id, status, schedule_min, check_in_min, note, " +
  "live_session_accounts(slot, account_id, duration_min, coins, usd, violation), session_reviews(result, note)";
const reviewRow = z.object({ result: z.enum(["approved", "rejected"]), note: z.string() });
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
    // Satu sesi paling banyak punya satu hasil. PostgREST bisa mengirimnya sebagai objek atau daftar.
    session_reviews: z.union([reviewRow, z.array(reviewRow)]).nullable(),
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
      review: (Array.isArray(row.session_reviews) ? row.session_reviews[0] : row.session_reviews) ?? null,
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

export const CATEGORY_COLUMNS = "id, name, type, group_name, is_sensitive, in_profit_loss";
export const categoryRow = z
  .object({
    id: z.string(),
    name: z.string(),
    type: cashType,
    group_name: z.string(),
    is_sensitive: z.boolean(),
    in_profit_loss: z.boolean(),
  })
  .transform(
    (row): CashCategory => ({
      id: row.id,
      name: row.name,
      type: row.type,
      groupName: row.group_name,
      isSensitive: row.is_sensitive,
      inProfitLoss: row.in_profit_loss,
    }),
  );

export const CASH_COLUMNS =
  "id, code, transaction_date, description, category_id, type, qty, amount, wallet_id, payee, reference, note, " +
  "debt_id, payout_month, payout_usd, payout_kind, payout_gross, payout_account_id, investor_id, items, receipt_path, payslip_id, partner_slip_id";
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
    wallet_id: z.string(),
    payee: z.string(),
    reference: z.string(),
    note: z.string(),
    debt_id: z.string().nullable(),
    payout_month: z.string().nullable(),
    payout_usd: z.number().nullable(),
    payout_kind: z.enum(PAYOUT_KINDS).nullable(),
    payout_gross: z.number().nullable(),
    payout_account_id: z.string().nullable(),
    investor_id: z.string().nullable(),
    items: z.array(z.object({ name: z.string(), qty: z.number(), price: z.number() })),
    receipt_path: z.string().nullable(),
    payslip_id: z.string().nullable(),
    partner_slip_id: z.string().nullable(),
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
      walletId: row.wallet_id,
      payee: row.payee,
      reference: row.reference,
      note: row.note,
      debtId: row.debt_id,
      payoutMonth: row.payout_month && monthOf(row.payout_month),
      payoutUsd: row.payout_usd,
      payoutKind: row.payout_kind,
      payoutGross: row.payout_gross,
      payoutAccountId: row.payout_account_id,
      investorId: row.investor_id,
      items: row.items,
      hasReceipt: row.receipt_path !== null,
      fromSlip: row.payslip_id !== null || row.partner_slip_id !== null,
    }),
  );

export const WALLET_COLUMNS = "id, name, type, status, is_default";
export const walletRow = z
  .object({
    id: z.string(),
    name: z.string(),
    type: z.enum(WALLET_TYPES),
    status: z.enum(["AKTIF", "NONAKTIF"]),
    is_default: z.boolean(),
  })
  .transform(
    (row): Wallet => ({ id: row.id, name: row.name, type: row.type, status: row.status, isDefault: row.is_default }),
  );

export const TRANSFER_COLUMNS = "id, code, transfer_date, from_wallet_id, to_wallet_id, amount, note";
export const transferRow = z
  .object({
    id: z.string(),
    code: z.string(),
    transfer_date: z.string(),
    from_wallet_id: z.string(),
    to_wallet_id: z.string(),
    amount: z.number(),
    note: z.string(),
  })
  .transform(
    (row): WalletTransfer => ({
      id: row.id,
      code: row.code,
      date: row.transfer_date,
      fromId: row.from_wallet_id,
      toId: row.to_wallet_id,
      amount: row.amount,
      note: row.note,
    }),
  );

export const balanceRow = z
  .object({ wallet_id: z.string(), balance: z.number() })
  .transform((row): [string, number] => [row.wallet_id, row.balance]);

export const DEBT_COLUMNS =
  `id, code, kind, host_id, staff_id, party, issue_date, due_date, amount, note, status, cash_transactions(${CASH_COLUMNS})`;
export const debtRow = z
  .object({
    id: z.string(),
    code: z.string(),
    kind: z.enum(DEBT_KINDS),
    host_id: z.string().nullable(),
    staff_id: z.string().nullable(),
    party: z.string(),
    issue_date: z.string(),
    due_date: z.string().nullable(),
    amount: z.number(),
    note: z.string(),
    status: z.enum(["AKTIF", "BATAL"]),
    cash_transactions: z.array(cashRow),
  })
  .transform(
    (row): Debt => ({
      id: row.id,
      code: row.code,
      kind: row.kind,
      hostId: row.host_id,
      staffId: row.staff_id,
      party: row.party,
      date: row.issue_date,
      dueDate: row.due_date,
      amount: row.amount,
      note: row.note,
      status: row.status,
      movements: row.cash_transactions,
    }),
  );

/** Bentuk yang diterima function save_debt. */
export const toDebtPayload = (debt: DebtInput) => ({
  kind: debt.kind,
  host_id: debt.hostId,
  staff_id: debt.staffId,
  party: debt.party,
  issue_date: debt.date,
  due_date: debt.dueDate,
  amount: debt.amount,
  note: debt.note,
  status: debt.status,
});

export const payoutTotalRow = z
  .object({ month: z.string(), live_usd: z.number(), paid_usd: z.number(), paid_amount: z.number(), paid_gross: z.number() })
  .transform(
    (row): PayoutTotal => ({
      month: monthOf(row.month),
      liveUsd: row.live_usd,
      paidUsd: row.paid_usd,
      paidAmount: row.paid_amount,
      paidGross: row.paid_gross,
    }),
  );
