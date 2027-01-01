import type { Agent, AgentInput, BonusResult, BonusRules, Creator, CreatorInput, PartnerInput, PartnerKind, PartnerSlip } from "@/domain/creator";
import type { BackstageResult } from "@/domain/backstage";
import type { SalaryCash } from "./payroll-source";
import type { SaveResult } from "./source";
import type { Viewer } from "./viewer";

export interface PartnerPayment extends Omit<SalaryCash, "repayCategoryId" | "repayments"> {
  kind: PartnerKind;
  personId: string;
  bonus: BonusResult;
  /** Isian yang dipakai menghitung. Ditolak kalau di database sudah berubah. */
  input: PartnerInput;
}

/** Host luar dan sub agent. Selalu kosong untuk manager. */
export interface PartnerSource {
  listAgents(viewer: Viewer): Promise<Agent[]>;
  saveAgent(viewer: Viewer, id: string | null, input: AgentInput): Promise<SaveResult>;
  listCreators(viewer: Viewer): Promise<Creator[]>;
  saveCreator(viewer: Viewer, id: string | null, input: CreatorInput): Promise<SaveResult>;
  /** null kalau belum diisi. */
  getBonusRules(viewer: Viewer): Promise<BonusRules | null>;
  saveBonusRules(viewer: Viewer, rules: BonusRules): Promise<SaveResult>;
  listPartnerSlips(viewer: Viewer, month: string): Promise<PartnerSlip[]>;
  /** Setelah dibayar, hanya komisinya yang bisa diubah. */
  savePartnerSlip(viewer: Viewer, kind: PartnerKind, personId: string, month: string, input: PartnerInput): Promise<SaveResult>;
  /** Hasil sebulan dari impor Backstage, termasuk username yang belum dikenal. */
  listBackstage(viewer: Viewer, month: string): Promise<BackstageResult[]>;
  /** Menimpa akun yang sama, dan mengisi slip host luar yang belum dibayar. */
  saveBackstage(viewer: Viewer, month: string, results: BackstageResult[]): Promise<SaveResult>;
  payPartner(viewer: Viewer, payment: PartnerPayment): Promise<SaveResult>;
}
