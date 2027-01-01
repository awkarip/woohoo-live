/**
 * Data asli dari Supabase. RLS yang menentukan baris mana yang boleh dibaca.
 * Filter agency_id di sini hanya supaya query memakai indeks.
 */
import type { DataSource } from "../source";
import { supabaseAccess } from "./access";
import { supabaseAttendance } from "./attendance";
import { supabaseCash } from "./cash";
import { supabaseClosing } from "./closing";
import { supabaseLive } from "./live";
import { supabaseOwnSchedule } from "./own-schedule";
import { supabasePartners } from "./partners";
import { supabasePayroll } from "./payroll";
import { supabasePeople } from "./people";
import { supabaseReports } from "./reports";
import { supabaseSettings } from "./settings";
import { supabaseWallets } from "./wallets";

export const supabaseSource: DataSource = {
  ...supabaseLive,
  ...supabaseCash,
  ...supabaseWallets,
  ...supabasePayroll,
  ...supabaseClosing,
  ...supabasePeople,
  ...supabaseAccess,
  ...supabasePartners,
  ...supabaseAttendance,
  ...supabaseReports,
  ...supabaseOwnSchedule,
  ...supabaseSettings,
};
