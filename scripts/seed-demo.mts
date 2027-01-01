/**
 * Mengisi proyek Supabase UJI COBA dengan dua agensi palsu dan sepuluh pengguna.
 * Jalankan: npm run db:seed
 * Password dibuat acak dan disimpan di .demo-users.local.json, yang tidak ikut masuk Git.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { demoAgencies, type DemoAgency } from "../src/data/demo/seed";
import { ROLE_LABELS } from "../src/domain/access";
import { todayInJakarta } from "../src/domain/calendar";
import { incompleteReason } from "../src/domain/session";
import { ROLES, type Role } from "../src/domain/types";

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

async function addUser(agencyId: string, agency: DemoAgency, role: Role) {
  const user = { email: `${role}.${agency.id}@example.com`, password: randomBytes(12).toString("base64url") };
  const { data, error } = await db.auth.admin.createUser({ ...user, email_confirm: true });
  if (error) throw new Error(`Gagal membuat ${user.email}: ${error.message}`);
  const name = `${ROLE_LABELS[role]} ${agency.name}`;
  await insert("members", [{ user_id: data.user.id, agency_id: agencyId, name, role }]);
  return { ...user, role, agency: agency.name };
}

/** Login host contoh. Tidak masuk ke members, karena anggota bisa membaca data agensi. */
async function addHostUser(agencyId: string, agency: DemoAgency, hostId: string) {
  const user = { email: `host.${agency.id}@example.com`, password: randomBytes(12).toString("base64url") };
  const { data, error } = await db.auth.admin.createUser({ ...user, email_confirm: true });
  if (error) throw new Error(`Gagal membuat ${user.email}: ${error.message}`);
  await insert("host_logins", [{ user_id: data.user.id, agency_id: agencyId, host_id: hostId }]);
  return { ...user, role: "host", agency: agency.name };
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
  // Rekening utama dibuat database bersama agensinya, jadi ID-nya diambil dari sana.
  const main = await db.from("wallets").select("id").eq("agency_id", agency_id).eq("is_default", true).single<{ id: string }>();
  if (main.error) throw new Error(`Gagal membaca rekening utama: ${main.error.message}`);
  for (const w of agency.wallets) if (w.isDefault) ids.set(w.id, main.data.id);
  await insert(
    "wallets",
    agency.wallets.filter((w) => !w.isDefault).map((w) => ({ id: idOf(w.id), agency_id, name: w.name, type: w.type, status: w.status })),
  );
  await insert(
    "cash_categories",
    agency.categories.map((c) => ({
      id: idOf(c.id),
      agency_id,
      name: c.name,
      type: c.type,
      group_name: c.groupName,
      is_sensitive: c.isSensitive,
      in_profit_loss: c.inProfitLoss,
    })),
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
    "session_reviews",
    agency.sessions.flatMap((s) => (s.review ? [{ agency_id, session_id: idOf(s.id), ...s.review }] : [])),
  );
  await insert("payroll_rules", [{ agency_id, rules: agency.payrollRules }]);
  await insert(
    "staff",
    agency.staff.map(({ payType, ...s }) => ({ ...s, id: idOf(s.id), agency_id, pay_type: payType })),
  );
  const { devices, pins, scans, corrections, schedules } = agency.attendance;
  const personOf = ({ kind, personId }: { kind: "host" | "staff"; personId: string }) => ({
    host_id: kind === "host" ? idOf(personId) : null,
    staff_id: kind === "staff" ? idOf(personId) : null,
  });
  // Kunci webhook dibuat database, jadi kunci contoh tidak pernah dipakai di proyek asli.
  await insert("attendance_devices", devices.map((d) => ({ agency_id, code: d.code, name: d.name, cloud_id: d.cloudId, status: d.status })));
  await insert("attendance_pins", pins.map((p) => ({ agency_id, pin: p.pin, ...personOf(p), schedule_min: p.scheduleMin })));
  await insert("attendance_scans", scans.map((s) => ({ agency_id, pin: s.pin, scanned_at: s.at, source: "import" })));
  await insert(
    "attendance_corrections",
    corrections.map((c) => ({ agency_id, ...personOf(c), work_date: c.date, in_min: c.inMin, out_min: c.outMin, reason: c.reason })),
  );
  await insert("attendance_schedules", schedules.map((s) => ({ agency_id, ...personOf(s), work_date: s.date, start_min: s.plan?.startMin ?? null, end_min: s.plan?.endMin ?? null, mark: s.mark })));
  await insert("investors", agency.investors.map((i) => ({ ...i, id: idOf(i.id), agency_id })));
  await insert("agents", agency.agents.map(({ parentId, ...a }) => ({ ...a, id: idOf(a.id), agency_id, parent_id: parentId && idOf(parentId) })));
  await insert("creators", agency.creators.map(({ agentId, ...c }) => ({ ...c, id: idOf(c.id), agency_id, agent_id: agentId && idOf(agentId) })));
  await insert("bonus_rules", [{ agency_id, rules: agency.bonusRules }]);
  await insert(
    "partner_slips",
    agency.partnerSlips.map(({ personId, month, input: { liveMin, ...input } }) => ({
      ...input,
      agency_id,
      creator_id: idOf(personId),
      month: `${month}-01`,
      live_min: liveMin,
    })),
  );
  // Tagihan masuk lebih dulu, karena kas menunjuk ke sini.
  await insert(
    "debts",
    agency.debts.map((d) => ({
      id: idOf(d.id),
      agency_id,
      code: d.code,
      kind: d.kind,
      host_id: d.hostId && idOf(d.hostId),
      staff_id: d.staffId && idOf(d.staffId),
      party: d.party,
      issue_date: d.date,
      due_date: d.dueDate,
      amount: d.amount,
      note: d.note,
      status: d.status,
    })),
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
      wallet_id: idOf(t.walletId),
      payee: t.payee,
      reference: t.reference,
      note: t.note,
      debt_id: t.debtId && idOf(t.debtId),
      payout_month: t.payoutMonth && `${t.payoutMonth}-01`,
      payout_usd: t.payoutUsd,
      payout_kind: t.payoutKind,
      payout_gross: t.payoutGross,
      payout_account_id: t.payoutAccountId && idOf(t.payoutAccountId),
      investor_id: t.investorId && idOf(t.investorId),
      items: t.items,
    })),
  );
  await insert(
    "wallet_transfers",
    agency.transfers.map((t) => ({
      id: idOf(t.id),
      agency_id,
      code: t.code,
      transfer_date: t.date,
      from_wallet_id: idOf(t.fromId),
      to_wallet_id: idOf(t.toId),
      amount: t.amount,
      note: t.note,
    })),
  );
  await insert(
    "exchange_rates",
    Object.entries(agency.rates).map(([month, usd_rate]) => ({ agency_id, month: `${month}-01`, usd_rate })),
  );
  await insert("monthly_closings", [
    { agency_id, month: `${agency.opening.month}-01`, opening_balance: agency.opening.amount },
  ]);
  const users = [];
  for (const role of ROLES) users.push(await addUser(agency_id, agency, role));
  const [host] = agency.hosts;
  return host ? [...users, await addHostUser(agency_id, agency, idOf(host.id))] : users;
}

// Pengaman: jangan pernah mencampur data palsu dengan data yang sudah ada.
const { count, error } = await db.from("agencies").select("id", { count: "exact", head: true });
if (error) throw new Error(`Tabel belum bisa dibaca. Migration sudah dijalankan? ${error.message}`);
if (count) throw new Error("Database ini sudah berisi agensi, jadi tidak diisi data palsu.");

const users = [];
for (const agency of demoAgencies(todayInJakarta())) users.push(...(await addAgency(agency)));
writeFileSync(OUTPUT, `${JSON.stringify(users, null, 2)}\n`);
process.stdout.write(`Selesai. Email dan password contoh ada di ${OUTPUT}\n`);
