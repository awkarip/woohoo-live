import type { PaidPayslip, Payslip, PayslipInput, Repayment } from "@/domain/payroll";
import type { PayrollRules } from "@/domain/payroll-rules";
import type { SaveResult } from "./source";
import type { Viewer } from "./viewer";

/** Kas yang dibuat saat gaji dibayar. */
export interface SalaryCash {
  month: string;
  date: string;
  description: string;
  walletId: string;
  categoryId: string;
  /** Kategori pelunasan kasbon. null kalau tidak ada potongan kasbon. */
  repayCategoryId: string | null;
  repayments: Repayment[];
}

export interface PayslipPayment extends SalaryCash, Omit<PaidPayslip, "cashNet"> {
  hostId: string;
}

/** Gaji hanya untuk owner. Untuk manager hasilnya kosong. */
export interface PayrollSource {
  /** null kalau aturannya belum diisi. */
  getPayrollRules(viewer: Viewer): Promise<PayrollRules | null>;
  savePayrollRules(viewer: Viewer, rules: PayrollRules): Promise<SaveResult>;
  listPayslips(viewer: Viewer, month: string): Promise<Payslip[]>;
  /** Slip yang sudah dibayar ditolak. */
  savePayslip(viewer: Viewer, hostId: string, month: string, input: PayslipInput): Promise<SaveResult>;
  /** Mencatat kasnya dan mengunci slip, dua-duanya atau tidak sama sekali. */
  payPayslip(viewer: Viewer, payment: PayslipPayment): Promise<SaveResult>;
}
