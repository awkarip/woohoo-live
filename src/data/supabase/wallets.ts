/** Rekening, transfer, kurs, dan saldo awal, dari Supabase. */
import { z } from "zod";
import { monthOf } from "@/domain/calendar";
import { createDataClient } from "@/lib/supabase/server";
import type { MonthlyRate } from "../source";
import type { WalletSource } from "../source";
import { COUNT, fetchAll, monthBounds } from "./fetch-all";
import * as rows from "./rows";
import { callSave, saveRow } from "./save-row";

export const supabaseWallets: WalletSource = {
  async listWallets(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("rekening", (from, to) =>
      supabase
        .from("wallets")
        .select(rows.WALLET_COLUMNS, COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("is_default", { ascending: false })
        .order("name")
        .range(from, to),
    );
    return z.array(rows.walletRow).parse(data);
  },

  async saveWallet(viewer, id, { name, type, status }) {
    const duplicateMessage = `${name} sudah ada di daftar.`;
    return saveRow(await createDataClient(), viewer, { table: "wallets", id, values: { name, type, status }, duplicateMessage });
  },

  async listTransfersByMonth(viewer, month) {
    const supabase = await createDataClient();
    const { start, end } = monthBounds(month);
    const data = await fetchAll("transfer", (from, to) =>
      supabase
        .from("wallet_transfers")
        .select(rows.TRANSFER_COLUMNS, COUNT)
        .eq("agency_id", viewer.agencyId)
        .gte("transfer_date", start)
        .lt("transfer_date", end)
        .order("transfer_date")
        .order("code")
        .range(from, to),
    );
    return z.array(rows.transferRow).parse(data);
  },

  async saveTransfer(viewer, id, input) {
    return saveRow(await createDataClient(), viewer, {
      table: "wallet_transfers",
      id,
      values: {
        transfer_date: input.date,
        from_wallet_id: input.fromId,
        to_wallet_id: input.toId,
        amount: input.amount,
        note: input.note,
      },
      duplicateMessage: "Data ini baru saja disimpan. Muat ulang halaman.",
    });
  },

  async getWalletBalances(viewer, month) {
    const supabase = await createDataClient();
    const { data, error } = await supabase.rpc("wallet_balances_for", {
      p_agency_id: viewer.agencyId,
      p_month: `${month}-01`,
    });
    if (error) throw new Error(`Gagal membaca saldo rekening: ${error.message}`);
    return new Map(z.array(rows.balanceRow).parse(data));
  },

  async getRate(viewer, month) {
    const supabase = await createDataClient();
    const { data, error } = await supabase
      .from("exchange_rates")
      .select("usd_rate")
      .eq("agency_id", viewer.agencyId)
      .lte("month", `${month}-01`)
      .order("month", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`Gagal membaca kurs: ${error.message}`);
    return z.object({ usd_rate: z.number() }).nullable().parse(data)?.usd_rate ?? null;
  },

  async listRates(viewer) {
    const supabase = await createDataClient();
    const data = await fetchAll("daftar kurs", (from, to) =>
      supabase
        .from("exchange_rates")
        .select("month, usd_rate", COUNT)
        .eq("agency_id", viewer.agencyId)
        .order("month", { ascending: false })
        .range(from, to),
    );
    const row = z.object({ month: z.string(), usd_rate: z.number() });
    return z.array(row).parse(data).map((r): MonthlyRate => ({ month: monthOf(r.month), rate: r.usd_rate }));
  },

  async saveRate(viewer, { month, rate }) {
    const args = { p_agency_id: viewer.agencyId, p_month: `${month}-01`, p_rate: rate };
    return callSave(await createDataClient(), "set_exchange_rate", args);
  },

  async getFirstBalance(viewer) {
    const supabase = await createDataClient();
    const { data, error } = await supabase
      .from("monthly_closings")
      .select("month, opening_balance")
      .eq("agency_id", viewer.agencyId)
      .not("opening_balance", "is", null)
      .order("month")
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`Gagal membaca saldo awal: ${error.message}`);
    const row = z.object({ month: z.string(), opening_balance: z.number() }).nullable().parse(data);
    return row && { month: monthOf(row.month), amount: row.opening_balance };
  },

  async saveFirstBalance(viewer, { month, amount }) {
    const args = { p_agency_id: viewer.agencyId, p_month: `${month}-01`, p_amount: amount };
    return callSave(await createDataClient(), "set_opening_balance", args);
  },

  async getOpeningBalance(viewer, month) {
    const supabase = await createDataClient();
    const { data, error } = await supabase.rpc("opening_balance_for", {
      p_agency_id: viewer.agencyId,
      p_month: `${month}-01`,
    });
    if (error) throw new Error(`Gagal membaca saldo awal: ${error.message}`);
    return z.number().nullable().parse(data);
  },
};
