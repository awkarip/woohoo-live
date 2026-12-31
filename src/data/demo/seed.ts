/**
 * Data palsu selama database belum ada. Semua nama dan angka di sini karangan.
 * Perubahan dari form hanya disimpan di memori, lalu hilang saat server dimatikan atau hari berganti.
 * Isinya dua agensi dengan kode yang sama (H01, S0001) untuk menguji pemisahan data.
 */
import { daysInMonth, shiftMonth } from "@/domain/calendar";
import type { OpeningBalance, RatesByMonth } from "@/domain/finance";
import type { CashCategory, CashTransaction, Host, LiveSession, SessionStatus, TiktokAccount } from "@/domain/types";

export interface DemoAgency {
  id: string;
  name: string;
  hosts: Host[];
  accounts: TiktokAccount[];
  categories: CashCategory[];
  sessions: LiveSession[];
  cash: CashTransaction[];
  rates: RatesByMonth;
  opening: OpeningBalance;
}

const HOST_NAMES = ["ALYA", "BUNGA", "CITRA", "DARA", "ELSA", "FANI", "GITA", "HANA", "INTAN", "JIHAN", "KIRANA", "LALA"];
const SCHEDULES = [360, 420, 420, 480, 610, 670, 730, 790, 790, 1090, 1160, 1425];
const SUFFIXES = [".live", "_game", ".play"];

const CATEGORIES: Omit<CashCategory, "id">[] = [
  { name: "Pendapatan Koin", type: "income", isSensitive: false },
  { name: "Biaya Gaji Host", type: "expense", isSensitive: true },
  { name: "Biaya Listrik", type: "expense", isSensitive: false },
  { name: "Biaya Aplikasi Streaming", type: "expense", isSensitive: false },
  { name: "Biaya Konsumsi", type: "expense", isSensitive: false },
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
  }));
  const accounts = hosts.slice(0, 10).map((host, i): TiktokAccount => ({
    id: `${id}-a${i + 1}`,
    code: code("AK", i + 1, 2),
    username: host.name.toLowerCase() + SUFFIXES[i % SUFFIXES.length],
    status: i === 9 ? "PERLU KONFIRMASI" : "AKTIF",
  }));
  const categories = CATEGORIES.map((category, i): CashCategory => ({ ...category, id: `${id}-c${i + 1}` }));

  const sessions: LiveSession[] = [];
  const cash: CashTransaction[] = [];
  const addCash = (date: string, categoryIndex: number, description: string, amount: number) => {
    const category = categories[categoryIndex];
    if (!category) return;
    const number = cash.length + 1;
    cash.push({
      id: `${id}-k${number}`,
      code: code("K", number, 4),
      date,
      description,
      categoryId: category.id,
      type: category.type,
      qty: 1,
      amount: Math.round(amount / 1000) * 1000,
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
        };
        if (present && i === 1 && day % 7 === 0) {
          session.accounts.push({ slot: 2, accountId: accounts[2]?.id ?? null, durationMin: 90, coins: 800, usd: 3.2, violation: "" });
        }
        sessions.push(session);
      });
      addCash(date, 0, "Setoran koin", 1_300_000 + random() * 1_200_000);
      if (day % 4 === 0) addCash(date, 4, "Konsumsi kantor", 150_000 + random() * 300_000);
      if (day === 10) addCash(date, 2, "Listrik kantor", 1_000_000);
      if (day === 10) addCash(date, 3, "Langganan aplikasi", 750_000);
      if (day === 28) addCash(date, 1, "Gaji host", 36_000_000);
    }
  }

  return {
    id,
    name,
    hosts,
    accounts,
    categories,
    sessions,
    cash,
    rates: { [firstMonth]: 17900 },
    opening: { month: firstMonth, amount: 5_000_000 },
  };
}

/** Disimpan di globalThis supaya perubahan saat mencoba tidak hilang ketika Next.js memuat ulang kode. */
const memory = globalThis as { demoData?: { today: string; agencies: DemoAgency[] } };

export function demoAgencies(today: string): DemoAgency[] {
  if (memory.demoData?.today !== today) {
    memory.demoData = {
      today,
      agencies: [
        buildAgency("demo-a", "Agensi Contoh A", 12, today, 7),
        buildAgency("demo-b", "Agensi Contoh B", 4, today, 99),
      ],
    };
  }
  return memory.demoData.agencies;
}