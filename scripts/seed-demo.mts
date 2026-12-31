/**
 * Mengisi proyek Supabase UJI COBA dengan dua agensi palsu dan empat pengguna.
 * Jalankan: npm run db:seed
 * Password dibuat acak dan disimpan di .demo-users.local.json, yang tidak ikut masuk Git.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { demoAgencies, type DemoAgency } from "../src/data/demo/seed";
import { todayInJakarta } from "../src/domain/calendar";
import { incompleteReason } from "../src/domain/session";

const OUTPUT = ".demo-users.local.json";
const BATCH = 500;

const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secretKey } = process.env;
if (!url || !secretKey) throw new Error("Isi SUPABASE_URL dan SUPABASE_SECRET_KEY di .env.local dulu.");
const db = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function insert(table: string, rows: object[]): Promise<void> {
  for (let i = 0; i < rows.length; i += BATCH) {
    const { error } = await db.from(table).insert(rows.slice(i, i + BATCH));
    if (error) throw new Error(`Gagal mengisi ${table}: ${error.message}`);
  }
}

async function addUser(agencyId: string, agency: DemoAgency, role: "owner" | "officer") {
  const user = { email: `${role}.${agency.id}@example.com`, password: randomBytes(12).toString("base64url") };
  const { data, error } = await db.auth.admin.createUser({ ...user, email_confirm: true });
  if (error) throw new Error(`Gagal membuat ${user.email}: ${error.message}`);
  const name = `${role === "owner" ? "Owner" : "Officer"} ${agency.name}`;
  await insert("members", [{ user_id: data.user.id, agency_id: agencyId, name, role }]);
  return { ...user, role, agency: agency.name };
}

async function addAgency(agency: DemoAgency) {
  const agency_id = randomUUID();
  // ID contoh bukan UUID, jadi tiap ID diberi pasangan UUID yang tetap selama script jalan.
  const ids = new Map<string, string>();
  const idOf = (key: string): string => {
    const id = ids.get(key) ?? randomUUID();
    ids.set(key, id);
    return id;
  };

  await insert("agencies", [{ id: agency_id, name: agency.name }]);
  await insert("hosts", agency.hosts.map((h) => ({ ...h, id: idOf(h.id), agency_id })));
  await insert("tiktok_accounts", agency.accounts.map((a) => ({ ...a, id: idOf(a.id), agency_id })));
  await insert(
    "cash_categories",
    agency.categories.map(({ isSensitive, ...c }) => ({ ...c, id: idOf(c.id), agency_id, is_sensitive: isSensitive })),
  );
  await insert(
    "live_sessions",
    agency.sessions.map((s) => ({
      id: idOf(s.id),
      agency_id,
      code: s.code,
      session_date: s.date,
      host_id: idOf(s.hostId),
      status: s.status,
      schedule_min: s.scheduleMin,
      check_in_min: s.checkInMin,
      needs_review: incompleteReason(s) !== null,
    })),
  );
  await insert(
    "live_session_accounts",
    agency.sessions.flatMap((s) =>
      s.accounts.map((a) => ({
        agency_id,
        session_id: idOf(s.id),
        slot: a.slot,
        account_id: a.accountId && idOf(a.accountId),
        duration_min: a.durationMin,
        coins: a.coins,
        usd: a.usd,
        violation: a.violation,
      })),
    ),
  );
  await insert(
    "cash_transactions",
    agency.cash.map((t) => ({
      agency_id,
      code: t.code,
      transaction_date: t.date,
      description: t.description,
      category_id: idOf(t.categoryId),
      type: t.type,
      qty: t.qty,
      amount: t.amount,
    })),
  );
  await insert(
    "exchange_rates",
    Object.entries(agency.rates).map(([month, usd_rate]) => ({ agency_id, month: `${month}-01`, usd_rate })),
  );
  await insert("monthly_closings", [
    { agency_id, month: `${agency.opening.month}-01`, opening_balance: agency.opening.amount },
  ]);
  return [await addUser(agency_id, agency, "owner"), await addUser(agency_id, agency, "officer")];
}

// Pengaman: jangan pernah mencampur data palsu dengan data yang sudah ada.
const { count, error } = await db.from("agencies").select("id", { count: "exact", head: true });
if (error) throw new Error(`Tabel belum bisa dibaca. Migration sudah dijalankan? ${error.message}`);
if (count) throw new Error("Database ini sudah berisi agensi, jadi tidak diisi data palsu.");

const users = [];
for (const agency of demoAgencies(todayInJakarta())) users.push(...(await addAgency(agency)));
writeFileSync(OUTPUT, `${JSON.stringify(users, null, 2)}\n`);
process.stdout.write(`Selesai. Email dan password contoh ada di ${OUTPUT}\n`);
