/**
 * Data palsu selama database belum ada. Semua nama dan angka di sini karangan.
 * Perubahan dari form hanya disimpan di memori, lalu hilang saat server dimatikan atau hari berganti.
 * Isinya dua agensi dengan kode yang sama (H01, S0001) untuk menguji pemisahan data.
 */
import type { Login } from "@/domain/access";
import { teamLogins } from "./logins-seed";
import { localAgency, localDataFile } from "./local-data";
import { buildReportSeed, type DemoReports } from "./reports-seed";
import { buildAttendanceSeed, type DemoAttendance } from "./attendance-seed";
import type { BackstageResult } from "@/domain/backstage";
import type { Agent, BonusRules, Creator, PartnerSlip } from "@/domain/creator";
import type { Investor } from "@/domain/investor";
import type { Staff, StaffPayslip } from "@/domain/staff";
import type { Closing } from "@/domain/closing";
import { incompleteReason } from "@/domain/session";
import type { Payslip } from "@/domain/payroll";
import type { PayrollRules } from "@/domain/payroll-rules";
import { daysInMonth, shiftMonth } from "@/domain/calendar";
import type { ChangeRow } from "@/domain/change-log";
import { EMPTY_COMPANY, type Company } from "@/domain/company";
import type { OpeningBalance, RatesByMonth } from "@/domain/finance";
import type { CashCategory, CashTransaction, Debt, Host, LiveSession, SessionStatus, TiktokAccount, Wallet, WalletTransfer } from "@/domain/types";
import { DEMO_AGENCY_NAME } from "@/lib/app-name";

export interface DemoAgency {
  id: string;
  name: string;
  hosts: Host[];
  accounts: TiktokAccount[];
  categories: CashCategory[];
  sessions: LiveSession[];
  cash: CashTransaction[];
  wallets: Wallet[];
  transfers: WalletTransfer[];
  /** Tanpa kasnya. Kas yang terkait ada di `cash`. */
  debts: Omit<Debt, "movements">[];
  rates: RatesByMonth;
  closings: Closing[];
  staff: Staff[];
  staffPayslips: (StaffPayslip & { cashIds: string[] })[];
  investors: Omit<Investor, "movements">[];
  agents: Agent[];
  creators: Creator[];
  bonusRules: BonusRules | null;
  partnerSlips: (PartnerSlip & { cashIds: string[] })[];
  /** Hasil impor Backstage. Kuncinya bulan, lalu username. */
  backstage: Map<string, Map<string, BackstageResult>>;
  /** Foto nota. Kuncinya ID kas. */
  receipts: Map<string, Uint8Array<ArrayBuffer>>;
  payrollRules: PayrollRules | null;
  /** `cashIds` adalah kas yang dibuat saat slip dibayar. */
  payslips: (Payslip & { cashIds: string[] })[];
  opening: OpeningBalance;
  attendance: DemoAttendance;
  reports: DemoReports;
  /** Tanpa email dan password, karena mode contoh tidak punya login. */
  logins: Login[];
  company: Company;
  /** Terlama di depan. Kosong setiap server dinyalakan. */
  changes: ChangeRow[];
}

const HOST_NAMES = ["ALYA", "BUNGA", "CITRA", "DARA", "ELSA", "FANI", "GITA", "HANA", "INTAN", "JIHAN", "KIRANA", "LALA"];
const SCHEDULES = [360, 420, 420, 480, 610, 670, 730, 790, 790, 1090, 1160, 1425];
const RATE = 16500;
const WITHDRAWAL_FEE = 6_500;
/** Angka karangan, bukan aturan agensi mana pun. */
const PAYROLL_RULES: PayrollRules = {
  baseMinCoins: 30_000,
  basePerCoin: 15,
  baseTier1Coins: 60_000,
  baseTier1Pay: 1_200_000,
  baseTier2Coins: 90_000,
  baseTier2Pay: 1_600_000,
  baseTier3Pay: 2_200_000,
  baseStepPay: 700_000,
  trainingPay: 300_000,
  validDayBonus: 200_000,
  validDays: 24,
  validHours: 150,
  dailyTier1Coins: 8_000,
  dailyTier1Bonus: 100_000,
  dailyTier2Coins: 15_000,
  dailyTier2Bonus: 200_000,
  contractBonusPct: 3,
  saweriaSharePct: 40,
  lateFinePerMinute: 1_000,
  absentFine: 100_000,
  coinValue: 65,
  violationRate: 16_500,
};
const SUFFIXES = [".live", "_game", ".play"];

const CATEGORIES: Omit<CashCategory, "id">[] = [
  { name: "Pendapatan Koin", type: "income", groupName: "Live", isSensitive: false, inProfitLoss: true },
  { name: "Biaya Gaji Host", type: "expense", groupName: "Gaji", isSensitive: true, inProfitLoss: true },
  { name: "Biaya Listrik", type: "expense", groupName: "Operasional", isSensitive: false, inProfitLoss: true },
  { name: "Biaya Aplikasi Streaming", type: "expense", groupName: "Peralatan & Aplikasi", isSensitive: false, inProfitLoss: true },
  { name: "Biaya Konsumsi", type: "expense", groupName: "Operasional", isSensitive: false, inProfitLoss: true },
  { name: "Pengambilan Owner", type: "expense", groupName: "Owner", isSensitive: true, inProfitLoss: false },
  { name: "Kasbon", type: "expense", groupName: "Kasbon", isSensitive: true, inProfitLoss: false },
  { name: "Pelunasan Kasbon", type: "income", groupName: "Kasbon", isSensitive: true, inProfitLoss: false },
  { name: "Kerja Sama Brand", type: "income", groupName: "Kerja Sama", isSensitive: false, inProfitLoss: true },
  { name: "Biaya Gaji Karyawan", type: "expense", groupName: "Gaji", isSensitive: true, inProfitLoss: true },
  { name: "Modal Investor", type: "income", groupName: "Investor", isSensitive: true, inProfitLoss: false },
  { name: "Pengembalian Investor", type: "expense", groupName: "Investor", isSensitive: true, inProfitLoss: false },
  { name: "Pendapatan Sosbuzz", type: "income", groupName: "Live", isSensitive: false, inProfitLoss: true },
  { name: "Pendapatan Agency", type: "income", groupName: "Live", isSensitive: false, inProfitLoss: true },
];

/** Angka karangan, bukan tabel bonus agensi. */
const BONUS_RULES: BonusRules = {
  tiers: [
    { days: 10, hours: 40 },
    { days: 14, hours: 60 },
    { days: 20, hours: 80 },
  ],
  rows: [
    { diamonds: 10_000, pay: [40_000, 60_000, 80_000] },
    { diamonds: 40_000, pay: [180_000, 220_000, 260_000] },
    { diamonds: 90_000, pay: [420_000, 480_000, 560_000] },
  ],
};
/** Nama, nomor agen, lalu Berlian, hari, jam, dan komisi untuk dua bulan. */
const CREATORS: [string, number | null, number[], number[]][] = [
  ["MIRA", 1, [38_000, 16, 70, 300_000], [45_000, 17, 66, 360_000]],
  ["LALA", 1, [12_000, 11, 45, 90_000], [9_000, 12, 50, 70_000]],
  ["YUNI", 2, [95_000, 22, 96, 760_000], [88_000, 21, 90, 700_000]],
  ["RATU", null, [15_000, 8, 30, 110_000], [16_000, 9, 35, 120_000]],
];

function buildPartners(id: string, firstMonth: string, thisMonth: string): Pick<DemoAgency, "agents" | "creators" | "bonusRules" | "partnerSlips"> {
  const slip = (i: number, month: string, [diamonds = 0, days = 0, hours = 0, commission = 0]: number[]) => ({
    kind: "creator" as const,
    personId: `${id}-hl${i + 1}`,
    month,
    input: { diamonds, days, liveMin: hours * 60, commission, amount: 0, note: "" },
    paid: null,
    cashIds: [],
  });
  return {
    agents: ["Agen Senior Contoh", "Agen Baru Contoh"].map((name, i) => ({
      id: `${id}-sa${i + 1}`, code: code("SA", i + 1, 2), name, parentId: i ? `${id}-sa1` : null, note: "", status: "AKTIF",
    })),
    creators: CREATORS.map(([name, agent], i) => ({
      id: `${id}-hl${i + 1}`, code: code("HL", i + 1, 3), name, username: `${name.toLowerCase()}.luar`, agentId: agent === null ? null : `${id}-sa${agent}`, note: "", status: "AKTIF",
    })),
    bonusRules: BONUS_RULES,
    partnerSlips: CREATORS.flatMap(([, , before, now], i) => [slip(i, shiftMonth(firstMonth, -1), before), slip(i, firstMonth, now)]).filter((s) => s.month < thisMonth),
  };
}

const STAFF: Pick<Staff, "name" | "position" | "division" | "payType" | "rate">[] = [
  { name: "WULAN", position: "Manager", division: "MANAGER", payType: "monthly", rate: 4_000_000 },
  { name: "BIMA", position: "Editor", division: "TIM PRODUKSI", payType: "monthly", rate: 2_500_000 },
  { name: "TIO", position: "Kameramen", division: "TIM PRODUKSI", payType: "daily", rate: 120_000 },
  { name: "SARI", position: "Desainer", division: "TIM PRODUKSI", payType: "project", rate: 0 },
  { name: "DEWI", position: "Talent manager", division: "TALENT MANAGER", payType: "monthly", rate: 3_000_000 },
];

const WALLETS: Omit<Wallet, "id">[] = [
  { name: "Kas Utama", type: "cash", status: "AKTIF", isDefault: true },
  { name: "Bank Contoh", type: "bank", status: "AKTIF", isDefault: false },
  { name: "E-Wallet Contoh", type: "ewallet", status: "AKTIF", isDefault: false },
];

/** Angka acak yang selalu sama untuk seed yang sama. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const code = (prefix: string, number: number, digits: number) => prefix + String(number).padStart(digits, "0");

function pickStatus(roll: number): SessionStatus {
  if (roll < 0.8) return "HADIR";
  if (roll < 0.86) return "SAKIT";
  return roll < 0.89 ? "IZIN" : "LIBUR";
}

function buildAgency(id: string, name: string, hostCount: number, today: string, seed: number): DemoAgency {
  const random = randomFrom(seed);
  const thisMonth = today.slice(0, 7);
  const firstMonth = shiftMonth(thisMonth, -1);

  const hosts = HOST_NAMES.slice(0, hostCount).map((hostName, i): Host => ({
    id: `${id}-h${i + 1}`,
    code: code("H", i + 1, 2),
    name: hostName,
    type: i < 6 ? "KONTRAK" : i < 10 ? "PROBATION" : "TRAINING",
    status: "AKTIF",
    note: i === 10 ? "Training sampai akhir bulan" : "",
  }));
  const accounts = hosts.slice(0, 10).map((host, i): TiktokAccount => ({
    id: `${id}-a${i + 1}`,
    code: code("AK", i + 1, 2),
    username: host.name.toLowerCase() + SUFFIXES[i % SUFFIXES.length],
    status: i === 9 ? "PERLU KONFIRMASI" : "AKTIF",
    note: i === 9 ? "Pastikan dulu akun ini masih dipakai" : "",
  }));
  const categories = CATEGORIES.map((category, i): CashCategory => ({ ...category, id: `${id}-c${i + 1}` }));

  const wallets = WALLETS.map((wallet, i): Wallet => ({ ...wallet, id: `${id}-w${i + 1}` }));
  const walletId = (index: number) => `${id}-w${index + 1}`;
  const transfers: WalletTransfer[] = [];
  const addTransfer = (date: string, from: number, to: number, amount: number, note: string) => {
    const number = transfers.length + 1;
    transfers.push({ id: `${id}-t${number}`, code: code("T", number, 4), date, fromId: walletId(from), toId: walletId(to), amount, note });
  };

  const sessions: LiveSession[] = [];
  const cash: CashTransaction[] = [];
  const debts: DemoAgency["debts"] = [];
  const addDebt = (debt: Partial<Debt> & Pick<Debt, "kind" | "date" | "amount">) => {
    const number = debts.length + 1;
    debts.push({ id: `${id}-p${number}`, code: code("P", number, 4), hostId: null, staffId: null, party: "", dueDate: null, note: "", status: "AKTIF", ...debt });
    return `${id}-p${number}`;
  };
  const addCash = (
    date: string,
    categoryIndex: number,
    description: string,
    amount: number,
    wallet: number,
    payee = "",
    links: Partial<Pick<CashTransaction, "debtId" | "payoutMonth" | "investorId" | "payoutKind" | "payoutAccountId">> = {},
  ) => {
    const category = categories[categoryIndex];
    if (!category) return;
    const number = cash.length + 1;
    const rounded = Math.round(amount / 1000) * 1000;
    cash.push({
      id: `${id}-k${number}`,
      code: code("K", number, 4),
      date,
      description,
      categoryId: category.id,
      type: category.type,
      qty: 1,
      amount: rounded,
      walletId: walletId(wallet),
      payee,
      reference: "",
      note: "",
      debtId: links.debtId ?? null,
      payoutMonth: links.payoutMonth ?? null,
      payoutUsd: links.payoutMonth ? Math.round((rounded / RATE) * 100) / 100 : null,
      payoutKind: links.payoutKind ?? null,
      // Contoh potongan: biaya tarik tetap per transaksi.
      payoutGross: links.payoutKind && links.payoutKind !== "commission" ? rounded + WITHDRAWAL_FEE : null,
      payoutAccountId: links.payoutAccountId ?? null,
      investorId: links.investorId ?? null,
      items: [],
      hasReceipt: false,
    fromSlip: false,
    });
  };

  for (const month of [firstMonth, thisMonth]) {
    // Hari ini sengaja dibiarkan kosong supaya daftar "Belum diisi" ada isinya.
    const lastDay = month === thisMonth ? Number(today.slice(8)) - 1 : daysInMonth(month);
    for (let day = 1; day <= lastDay; day++) {
      const date = `${month}-${String(day).padStart(2, "0")}`;
      hosts.forEach((host, i) => {
        const status = pickStatus(random());
        const present = status === "HADIR";
        const schedule = SCHEDULES[i] ?? 480;
        const coins = present ? Math.round((600 + random() * 4200) * (1.9 - i * 0.1)) : 0;
        const number = sessions.length + 1;
        const session: LiveSession = {
          id: `${id}-s${number}`,
          code: code("S", number, 4),
          date,
          hostId: host.id,
          status: day === lastDay && i === 4 ? null : status,
          scheduleMin: schedule,
          checkInMin: present ? (schedule + Math.round(random() * random() * 40) - 6 + 1440) % 1440 : null,
          note: "",
          accounts: [
            {
              slot: 1,
              accountId: accounts[i % accounts.length]?.id ?? null,
              durationMin: present ? 300 + Math.round(random() * 200) : null,
              coins,
              usd: Math.round(coins * 0.4) / 100,
              violation: present && random() < 0.12 ? "39,5%" : "",
            },
          ],
          review: null,
        };
        if (present && i === 1 && day % 7 === 0) {
          session.accounts.push({ slot: 2, accountId: accounts[2]?.id ?? null, durationMin: 90, coins: 800, usd: 3.2, violation: "" });
        }
        const [first] = session.accounts;
        // Pelanggaran mengurangi USD yang diterima. Sebagian kena dua kali dalam satu live.
        if (first?.violation) {
          const [violation, share] = ([["39,5%", 39.5], ["35%", 36], ["39%+30%", 34]] as const)[day % 3] ?? ["39,5%", 39.5];
          first.violation = violation;
          first.usd = Math.round((coins * share) / 100) / 100;
        }
        // Satu contoh salah ketik: koma USD bergeser.
        if (present && first && day === lastDay && i === 0) first.usd = Math.round(first.usd * 1000) / 100;
        // Tiga hari terakhir belum diperiksa, dan satu data ditolak sebagai contoh.
        if (day <= lastDay - 3 && !incompleteReason(session)) session.review = { result: "approved", note: "" };
        if (day === lastDay - 3 && i === 2) session.review = { result: "rejected", note: "Koin tidak cocok dengan TikTok" };
        sessions.push(session);
      });
      addCash(date, 0, "Setoran koin", 1_300_000 + random() * 1_200_000, 1, "TikTok", { payoutKind: "gift", payoutMonth: month, payoutAccountId: accounts[day % accounts.length]?.id ?? null });
      if (month === firstMonth && day === 30) addCash(date, 13, "Pendapatan agency", 4_000_000, 1, "TikTok", { payoutMonth: month, payoutKind: "commission" });
      if (day === 14) addCash(date, 12, "Tarik sosbuzz", 850_000, 2, "TikTok", { payoutKind: "sosbuzz", payoutMonth: month, payoutAccountId: accounts[0]?.id ?? null });
      if (month === firstMonth && day === 3) addCash(date, 10, "Modal awal", 10_000_000, 1, "Investor Contoh", { investorId: `${id}-iv1` });
      if (month === firstMonth && day === 12) {
        const kasbon = addDebt({ kind: "advance", hostId: hosts[0]?.id ?? null, date, amount: 1_000_000, note: "Dicicil dua kali" });
        addCash(date, 6, "P0001 ALYA", 1_000_000, 0, "ALYA", { debtId: kasbon });
        addCash(`${month}-28`, 7, "Pembayaran P0001 ALYA", 400_000, 0, "ALYA", { debtId: kasbon });
      }
      if (month === firstMonth && day === 20) {
        const piutang = addDebt({ kind: "receivable", party: "Brand Contoh", date, dueDate: `${month}-28`, amount: 5_000_000 });
        addCash(`${month}-25`, 8, "Pembayaran P0002 Brand Contoh", 2_000_000, 1, "Brand Contoh", { debtId: piutang });
      }
      if (day % 4 === 0) addCash(date, 4, "Konsumsi kantor", 150_000 + random() * 300_000, 0, "Warung Contoh");
      if (day === 5) addTransfer(date, 1, 0, 1_500_000, "Isi kas tunai");
      if (day === 5) addTransfer(date, 1, 2, 1_000_000, "Isi e-wallet");
      if (day === 10) addCash(date, 2, "Listrik kantor", 1_000_000, 1, "Penyedia listrik");
      if (day === 10) addCash(date, 3, "Langganan aplikasi", 750_000, 2, "Aplikasi Contoh");
      if (day === 15) addCash(date, 5, "Pengambilan owner", 3_000_000, 1);
      if (day === 28) addCash(date, 1, "Gaji host", 36_000_000, 1);
    }
  }

  addDebt({ kind: "payable", party: "Vendor Internet Contoh", date: `${thisMonth}-01`, dueDate: `${shiftMonth(thisMonth, 1)}-05`, amount: 1_200_000 });

  const staff = STAFF.map((person, i): Staff => ({ ...person, id: `${id}-kr${i + 1}`, code: code("KR", i + 1, 2), status: "AKTIF" }));

  return {
    id,
    name,
    hosts,
    accounts,
    categories,
    sessions,
    cash,
    wallets,
    transfers,
    debts,
    payrollRules: { ...PAYROLL_RULES },
    payslips: [],
    closings: [],
    staff,
    attendance: buildAttendanceSeed(id, { hosts, staff, sessions, schedules: SCHEDULES, today }),
    reports: buildReportSeed(id, today),
    logins: [
      ...teamLogins(staff),
      ...hosts.slice(0, 2).map((h) => ({ id: `demo-${h.id}`, name: h.name, role: "host" as const, status: "AKTIF" as const, hostId: h.id, staffId: null })),
    ],
    company: { ...EMPTY_COMPANY, address: "Jl. Contoh No. 1, Jakarta", shifts: [{ name: "Pagi", startMin: 420 }, { name: "Siang", startMin: 790 }, { name: "Malam", startMin: 1160 }] },
    changes: [],
    staffPayslips: [],
    investors: [{ id: `${id}-iv1`, code: "IV01", name: "Investor Contoh", note: "", status: "AKTIF" }],
    receipts: new Map(),
    backstage: new Map(),
    ...buildPartners(id, firstMonth, thisMonth),
    rates: { [firstMonth]: RATE },
    opening: { month: firstMonth, amount: 5_000_000 },
  };
}

/** Disimpan di globalThis supaya perubahan saat mencoba tidak hilang ketika Next.js memuat ulang kode. */
const memory = globalThis as { demoData?: { today: string; agencies: DemoAgency[] } };

export function demoAgencies(today: string): DemoAgency[] {
  if (memory.demoData?.today !== today) {
    const local = localDataFile();
    memory.demoData = {
      today,
      agencies: [
        local ? localAgency(local, "demo-a", DEMO_AGENCY_NAME) : buildAgency("demo-a", DEMO_AGENCY_NAME, 12, today, 7),
        buildAgency("demo-b", "Agensi Contoh B", 4, today, 99),
      ],
    };
  }
  return memory.demoData.agencies;
}