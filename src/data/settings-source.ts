import type { ChangeQuery, ChangeRow } from "@/domain/change-log";
import type { Company, CompanyInput, Shift } from "@/domain/company";
import type { SaveResult } from "./source";
import type { Viewer } from "./viewer";

/** Profil agensi dan riwayat perubahan. Semua tim membaca profilnya, hanya owner yang mengubah. */
export interface SettingsSource {
  getCompany(viewer: Viewer): Promise<Company>;
  saveCompany(viewer: Viewer, input: CompanyInput): Promise<SaveResult>;
  saveShifts(viewer: Viewer, shifts: Shift[]): Promise<SaveResult>;
  /** Terbaru di atas. Selalu kosong selain untuk owner, karena isinya bisa memuat gaji. */
  listChanges(viewer: Viewer, query: ChangeQuery): Promise<ChangeRow[]>;
}
