/** Data palsu untuk mode contoh. Hak aksesnya meniru RLS di database. */
import type { DataSource } from "../source";
import { demoAccess } from "./access";
import { demoAttendance } from "./attendance";
import { demoCash } from "./cash";
import { withChangeLog } from "./changes";
import { demoClosing } from "./closing";
import { demoLive } from "./live";
import { demoOwnSchedule } from "./own-schedule";
import { demoPartners } from "./partners";
import { demoPayroll } from "./payroll";
import { demoPeople } from "./people";
import { demoReports } from "./reports";
import { demoSettings } from "./settings";
import { demoWallets } from "./wallets";

export const demoSource: DataSource = withChangeLog({
  ...demoLive,
  ...demoCash,
  ...demoWallets,
  ...demoPayroll,
  ...demoClosing,
  ...demoPeople,
  ...demoAccess,
  ...demoPartners,
  ...demoAttendance,
  ...demoReports,
  ...demoOwnSchedule,
  ...demoSettings,
});
