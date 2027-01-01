/** Mengubah hasil baca WOOHOO MASTER menjadi isi mode contoh. Angkanya tidak diubah. */
import type { LocalData } from "../../src/data/demo/local-data";
import { EMPTY_PAYSLIP, type PayslipInput } from "../../src/domain/payroll";
import type { PayrollRules } from "../../src/domain/payroll-rules";
import type { ImportData } from "../import/convert";

/** Yang tidak ada di WOOHOO MASTER. Ditulis di file terpisah, juga di luar repo. */
export interface LocalExtras {
  rules?: PayrollRules;
  /** Isian slip per nama host. */
  payslips?: ({ host: string } & Partial<PayslipInput>)[];
}

/** Kasbon adalah pinjaman, jadi mengurangi saldo tapi bukan biaya. */
const LOAN = /kasbon/i;

export function buildLocalData(data: ImportData, extras: LocalExtras = {}): LocalData {
  const categoryId = new Map(data.categories.map((c, i) => [c.name, `c${i + 1}`]));
  const month = (date: string) => date.slice(0, 7);
  const firstMonth = data.opening ? month(data.opening.month) : "";
  return {
    hosts: data.hosts.map((h) => ({ ...h, id: h.code })),
    accounts: data.accounts.map((a) => ({ ...a, id: a.code })),
    categories: data.categories.map((c) => ({ id: categoryId.get(c.name) ?? "", name: c.name, type: c.type, groupName: c.group_name, isSensitive: c.is_sensitive, inProfitLoss: !LOAN.test(c.name) })),
    sessions: data.sessions.map((s) => ({
      id: s.code,
      code: s.code,
      date: s.session_date,
      hostId: s.host_code,
      status: s.status,
      scheduleMin: s.schedule_min,
      checkInMin: s.check_in_min,
      note: s.note,
      accounts: s.accounts.map((a) => ({ slot: a.slot, accountId: a.account_code, durationMin: a.duration_min, coins: a.coins, usd: a.usd, violation: a.violation })),
      review: null,
    })),
    cash: data.cash.map((k) => ({
      id: k.code,
      code: k.code,
      date: k.transaction_date,
      description: k.description,
      categoryId: categoryId.get(k.category_name) ?? "",
      type: k.type,
      qty: k.qty,
      amount: k.amount,
      walletId: "w1",
      payee: "",
      reference: "",
      note: k.note,
      debtId: null,
      payoutMonth: null,
      payoutUsd: null,
      payoutKind: null,
      payoutGross: null,
      payoutAccountId: null,
      investorId: null,
      items: [],
      hasReceipt: false,
    fromSlip: false,
    })),
    wallets: [{ id: "w1", name: "Kas", type: "cash", status: "AKTIF", isDefault: true }],
    rates: Object.fromEntries(data.rates.map((r) => [month(r.month), r.usd_rate])),
    opening: { month: firstMonth, amount: data.opening?.amount ?? 0 },
    payrollRules: extras.rules ?? null,
    payslips: (extras.payslips ?? []).flatMap(({ host, ...input }) => {
      const found = data.hosts.find((h) => h.name === host);
      return found ? [{ hostId: found.code, month: firstMonth, input: { ...EMPTY_PAYSLIP, ...input }, paid: null, cashIds: [] }] : [];
    }),
  };
}
