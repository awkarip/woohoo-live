/** Kas, kategori, utang piutang, dan pencairan TikTok, dari Supabase. */
import { z } from "zod";
import type { CashInput } from "@/domain/finance-input";
import { createDataClient } from "@/lib/supabase/server";
import type { CashSource } from "../source";
import { COUNT, fetchAll, monthBounds } from "./fetch-all";
import * as rows from "./rows";
import { addRows, callSave, saveRow } from "./save-row";

const cashValues = (input: CashInput) => ({
  transaction_date: input.date,
  category_id: input.categoryId,
  description: input.description,
  qty: input.qty,
  amount: input.amount,
  wallet_id: input.walletId,
  payee: input.payee,
  reference: input.reference,
  note: input.note,
  payout_month: input.payoutMonth && `${input.payoutMonth}-01`,
  payout_usd: input.payoutUsd,
  payout_kind: input.payoutKind,
  payout_gross: input.payoutGross,
  payout_account_id: input.payoutAccountId,
});

export const supabaseCash: CashSource = {
  async listCashCategories(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("kategori kas", (from, to) =>
      supabase
        .from("cash_categories")
        .select(rows.CATEGORY_COLUMNS, COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("name")
        .range(from, to),
    );
    return z.array(rows.categoryRow).parse(data);
  },

  async saveCategory(viewer, id, input) {
    const values = {
      name: input.name,
      group_name: input.groupName,
      is_sensitive: input.isSensitive,
      in_profit_loss: input.inProfitLoss,
    };
    return saveRow(await createDataClient(), viewer, {
      table: "cash_categories",
      id,
      values: id ? values : { ...values, type: input.type },
      duplicateMessage: `${input.name} sudah ada di daftar.`,
    });
  },

  async listCashByMonth(viewer, month) {
    const supabase = await createDataClient();
    const { start, end } = monthBounds(month);
    const data = await fetchAll("kas", (from, to) =>
      supabase
        .from("cash_transactions")
        .select(rows.CASH_COLUMNS, COUNT)
        .eq("agency_id", viewer.agencyId)
        .gte("transaction_date", start)
        .lt("transaction_date", end)
        .order("transaction_date")
        .order("code")
        .range(from, to),
    );
    return z.array(rows.cashRow).parse(data);
  },

  async saveCash(viewer, id, input, fixType) {
    return saveRow(await createDataClient(), viewer, {
      table: "cash_transactions",
      id,
      values: { ...cashValues(input), ...(id && fixType && { type: fixType }) },
      duplicateMessage: "Data ini baru saja disimpan. Muat ulang halaman.",
    });
  },

  async addCash(viewer, inputs) {
    // Satu perintah insert, jadi semuanya tersimpan atau tidak sama sekali.
    return addRows(await createDataClient(), viewer, "cash_transactions", inputs.map(cashValues));
  },

  async saveCashItems(viewer, cashId, items) {
    return saveRow(await createDataClient(), viewer, { table: "cash_transactions", id: cashId, values: { items }, duplicateMessage: "" });
  },

  async listDebts(viewer, since) {
    const supabase = await createDataClient();
    const data = await fetchAll("tagihan", (from, to) =>
      supabase
        .rpc("debts_since", { p_agency_id: viewer.agencyId, p_since: since }, COUNT)
        .select(rows.DEBT_COLUMNS)
        .order("code")
        .range(from, to),
    );
    return z.array(rows.debtRow).parse(data);
  },

  async saveDebt(viewer, id, input, disbursement) {
    return callSave(await createDataClient(), "save_debt", {
      p_agency_id: viewer.agencyId,
      p_id: id,
      p_debt: rows.toDebtPayload(input),
      p_wallet_id: disbursement?.walletId ?? null,
      p_category_id: disbursement?.categoryId ?? null,
    });
  },

  async payDebt(viewer, debtId, input) {
    return saveRow(await createDataClient(), viewer, {
      table: "cash_transactions",
      id: null,
      values: { ...cashValues(input), debt_id: debtId },
      duplicateMessage: "Data ini baru saja disimpan. Muat ulang halaman.",
    });
  },

  async listPayouts(viewer, liveMonth) {
    const supabase = await createDataClient();
    const data = await fetchAll("pencairan", (from, to) =>
      supabase
        .from("cash_transactions")
        .select(rows.CASH_COLUMNS, COUNT)
        .eq("agency_id", viewer.agencyId)
        .eq("payout_month", `${liveMonth}-01`)
        .order("transaction_date")
        .order("code")
        .range(from, to),
    );
    return z.array(rows.cashRow).parse(data);
  },

  async listPayoutTotals(viewer, from, to) {
    const supabase = await createDataClient();
    const { data, error } = await supabase.rpc("payout_totals", {
      p_agency_id: viewer.agencyId,
      p_from: `${from}-01`,
      p_to: `${to}-01`,
    });
    if (error) throw new Error(`Gagal membaca total pencairan: ${error.message}`);
    return z.array(rows.payoutTotalRow).parse(data);
  },
};
