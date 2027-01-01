/** Rekening, transfer, kurs, dan saldo awal, di mode contoh. */
import { monthOf } from "@/domain/calendar";
import { canSeeFinance, openingBalanceFor, rateForMonth } from "@/domain/finance";
import { openingBalances } from "@/domain/wallet";
import type { WalletSource } from "../source";
import { agencyOf, isReadOnly, lockedMonth, NOT_FOUND, READ_ONLY, WALLET_INACTIVE } from "./store";

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const demoWallets: WalletSource = {
  async listWallets(viewer) {
    return agencyOf(viewer).wallets;
  },

  async saveWallet(viewer, id, input) {
    if (isReadOnly()) return READ_ONLY;
    const { id: agencyId, wallets } = agencyOf(viewer);
    if (wallets.some((w) => w.id !== id && sameName(w.name, input.name))) {
      return { ok: false, error: `${input.name} sudah ada di daftar.` };
    }
    if (!id) {
      wallets.push({ ...input, id: `${agencyId}-w${wallets.length + 1}`, isDefault: false });
      return { ok: true };
    }
    const current = wallets.find((w) => w.id === id);
    if (!current) return NOT_FOUND;
    if (current.isDefault && input.status !== "AKTIF") return { ok: false, error: "Rekening utama harus tetap aktif." };
    Object.assign(current, input);
    return { ok: true };
  },

  async listTransfersByMonth(viewer, month) {
    return canSeeFinance(viewer.role) ? agencyOf(viewer).transfers.filter((t) => monthOf(t.date) === month) : [];
  },

  async saveTransfer(viewer, id, input) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const { id: agencyId, wallets, transfers } = agency;
    const current = transfers.find((t) => t.id === id);
    const locked = lockedMonth(agency, input.date, current?.date);
    if (locked) return locked;
    const canUse = (walletId: string, before?: string) =>
      wallets.some((w) => w.id === walletId && (w.status === "AKTIF" || walletId === before));
    if (!canUse(input.fromId, current?.fromId) || !canUse(input.toId, current?.toId)) return WALLET_INACTIVE;
    if (!id) {
      const number = transfers.length + 1;
      transfers.push({ ...input, id: `${agencyId}-t${number}`, code: `T${String(number).padStart(4, "0")}` });
      return { ok: true };
    }
    if (!current) return NOT_FOUND;
    Object.assign(current, input);
    return { ok: true };
  },

  async getWalletBalances(viewer, month) {
    if (!canSeeFinance(viewer.role)) return new Map();
    const { opening, wallets, cash, transfers } = agencyOf(viewer);
    return openingBalances(month, opening, wallets, cash, transfers);
  },

  async listRates(viewer) {
    const rates = Object.entries(agencyOf(viewer).rates).map(([month, rate]) => ({ month, rate }));
    return rates.sort((a, b) => b.month.localeCompare(a.month));
  },

  async saveRate(viewer, { month, rate }) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const locked = lockedMonth(agency, month);
    if (locked) return locked;
    agency.rates[month] = rate;
    return { ok: true };
  },

  async getFirstBalance(viewer) {
    return canSeeFinance(viewer.role) ? agencyOf(viewer).opening : null;
  },

  async saveFirstBalance(viewer, input) {
    if (isReadOnly()) return READ_ONLY;
    const agency = agencyOf(viewer);
    const locked = lockedMonth(agency, agency.opening.month, input.month);
    if (locked) return locked;
    agency.opening = input;
    return { ok: true };
  },

  async getRate(viewer, month) {
    return rateForMonth(agencyOf(viewer).rates, month);
  },

  async getOpeningBalance(viewer, month) {
    if (!canSeeFinance(viewer.role)) return null;
    const agency = agencyOf(viewer);
    return openingBalanceFor(month, agency.opening, agency.cash);
  },
};
