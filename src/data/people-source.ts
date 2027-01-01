import type { CashInput } from "@/domain/finance-input";
import type { Investor, InvestorInput } from "@/domain/investor";
import type { PaidStaffPayslip, Staff, StaffInput, StaffPayslip, StaffPayslipInput } from "@/domain/staff";
import type { SalaryCash } from "./payroll-source";
import type { SaveResult } from "./source";
import type { Viewer } from "./viewer";

export interface StaffPayment extends SalaryCash, Omit<PaidStaffPayslip, "cashNet"> {
  staffId: string;
}

/** Karyawan, investor, dan foto nota. Dua yang pertama selalu kosong untuk manager. */
export interface PeopleSource {
  listStaff(viewer: Viewer): Promise<Staff[]>;
  saveStaff(viewer: Viewer, id: string | null, input: StaffInput): Promise<SaveResult>;
  listStaffPayslips(viewer: Viewer, month: string): Promise<StaffPayslip[]>;
  /** Slip yang sudah dibayar ditolak. */
  saveStaffPayslip(viewer: Viewer, staffId: string, month: string, input: StaffPayslipInput): Promise<SaveResult>;
  payStaff(viewer: Viewer, payment: StaffPayment): Promise<SaveResult>;
  listInvestors(viewer: Viewer): Promise<Investor[]>;
  saveInvestor(viewer: Viewer, id: string | null, input: InvestorInput): Promise<SaveResult>;
  /** Mencatat modal masuk atau pengembaliannya di Kas. */
  addInvestorCash(viewer: Viewer, investorId: string, input: CashInput): Promise<SaveResult>;
  /** Foto JPEG. null kalau tidak ada, atau transaksinya tidak boleh dilihat. */
  getReceipt(viewer: Viewer, cashId: string): Promise<Uint8Array<ArrayBuffer> | null>;
  saveReceipt(viewer: Viewer, cashId: string, photo: Uint8Array<ArrayBuffer>): Promise<SaveResult>;
}
