import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { A, as, B, createDatabase, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const DENIED = /permission denied|row-level security/;
const INPUT = { diamonds: 1000, days: 20, live_min: 4800, commission: 0, amount: 0, note: "" };

const save = (run: Run, input: object = {}, person: "creator" | "agent" = "creator", x = A) =>
  run("select public.save_partner_slip($1, $2, $3, '2026-11-01', $4)", [
    x.agency, person === "creator" ? x.creator : null, person === "agent" ? x.agent : null, JSON.stringify({ ...INPUT, ...input }),
  ]);
const pay = (run: Run, net: number, seen: object = { diamonds: 1000, days: 20, live_min: 4800 }, person: "creator" | "agent" = "creator", category = A.salary) =>
  run("select public.pay_partner_slip($1, $2, $3, '2026-11-01', '2026-12-01', $4, $5, 'Bonus Nov 2026', $6, $7)", [
    A.agency, person === "creator" ? A.creator : null, person === "agent" ? A.agent : null,
    JSON.stringify({ net, tier: 3, reached: 1000 }), JSON.stringify(seen), A.bank, category,
  ]);

it("bonus tercatat di kas, dan tidak bisa dibayar dua kali", async () => {
  expect(await as(db, A.owner, async (run) => {
    await save(run);
    await pay(run, 700);
    return run("select type, amount::int, payee from public.cash_transactions where partner_slip_id is not null");
  })).toEqual([{ type: "expense", amount: 700, payee: "MIRA" }]);
  await expect(as(db, A.owner, async (run) => {
    await save(run);
    await pay(run, 700);
    return pay(run, 700);
  })).rejects.toThrow(/sudah dibayar/);
});

it("setelah dibayar hanya komisi yang bisa diubah", async () => {
  const edit = (input: object) => as(db, A.owner, async (run) => {
    await save(run);
    await pay(run, 700);
    await save(run, input);
    return run("select commission::int from public.partner_slips where month = '2026-11-01'");
  });
  expect(await edit({ commission: 50 })).toEqual([{ commission: 50 }]);
  await expect(edit({ diamonds: 2000 })).rejects.toThrow(/hanya komisinya/);
});

it("menolak slip yang belum diisi, nol, sudah berubah, atau kategori yang terlihat manager", async () => {
  await expect(as(db, A.owner, (run) => pay(run, 700))).rejects.toThrow(/Isi dulu/);
  const attempt = (net: number, seen?: object, category?: string) => as(db, A.owner, async (run) => {
    await save(run);
    return pay(run, net, seen, "creator", category);
  });
  await expect(attempt(0)).rejects.toThrow(/Tidak ada/);
  await expect(attempt(700, { diamonds: 999 })).rejects.toThrow(/baru saja diubah/);
  await expect(attempt(700, undefined, A.income)).rejects.toThrow(/hanya bisa dilihat owner/);
});

it("sub agent dibayar sebesar isiannya", async () => {
  const attempt = (net: number) => as(db, A.owner, async (run) => {
    await save(run, { amount: 300 }, "agent");
    await pay(run, net, { amount: 300 }, "agent");
    return run("select payee from public.cash_transactions where partner_slip_id is not null");
  });
  expect(await attempt(300)).toEqual([{ payee: "Agen Contoh" }]);
  await expect(attempt(301)).rejects.toThrow(/baru saja diubah/);
});

it("satu akun tidak bisa aktif sebagai akun agensi dan host luar", async () => {
  const addAccount = (user: string, username: string) => as(db, user, (run) =>
    run("insert into public.tiktok_accounts (agency_id, username) values ($1, $2) returning username", [A.agency, username]));
  await expect(addAccount(A.manager, "mira.luar")).rejects.toThrow(/akun host luar/);
  expect(await addAccount(A.manager, "akun.baru")).toHaveLength(1);
  const addCreator = (status: string) => as(db, A.owner, async (run) => {
    await run("insert into public.tiktok_accounts (agency_id, username, status) values ($1, 'pindahan', $2)", [A.agency, status]);
    return run("insert into public.creators (agency_id, name, username) values ($1, 'X', 'pindahan') returning name", [A.agency]);
  });
  await expect(addCreator("AKTIF")).rejects.toThrow(/akun agensi/);
  expect(await addCreator("NONAKTIF")).toHaveLength(1);
});

it("manager dan agensi lain tidak bisa membaca atau mengisi", async () => {
  for (const table of ["agents", "creators", "bonus_rules", "partner_slips"]) {
    expect(await as(db, A.manager, (run) => run(`select * from public.${table}`)), table).toEqual([]);
    expect(await as(db, A.owner, (run) => run(`select * from public.${table}`)), table).toHaveLength(1);
  }
  await expect(as(db, A.manager, (run) => save(run))).rejects.toThrow(DENIED);
  await expect(as(db, A.owner, (run) => save(run, {}, "creator", B))).rejects.toThrow(DENIED);
  await expect(as(db, A.manager, (run) => run(
    `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount, partner_slip_id)
     values ($1, '2026-11-05', 'x', $2, 1, gen_random_uuid())`, [A.agency, A.income],
  ))).rejects.toThrow(/Slip bonus tidak ditemukan/);
});

it("impor Backstage menimpa akun yang sama, mengisi slip host luar, dan tidak menyentuh yang sudah dibayar", async () => {
  const load = (run: Run, rows: object[], x = A) => run("select public.import_backstage($1, '2026-11-01', $2)", [x.agency, JSON.stringify(rows)]);
  const row = (username: string, diamonds: number, live_min: number | null = 60, days: number | null = 1) => ({ username, diamonds, live_min, days });
  const results = (run: Run) => run("select username, diamonds::int, live_min, days from public.backstage_results where month = '2026-11-01' order by username");
  const slips = (run: Run) => run("select diamonds::int, live_min, days, commission::int from public.partner_slips where month = '2026-11-01'");

  expect(await as(db, A.owner, async (run) => {
    await load(run, [row("mira.luar", 10), row("asing", 3)]);
    await load(run, [row("mira.luar", 20, null, null)]);
    return [await results(run), await slips(run)];
  })).toEqual([
    [{ username: "asing", diamonds: 3, live_min: 60, days: 1 }, { username: "mira.luar", diamonds: 20, live_min: null, days: null }],
    [{ diamonds: 20, live_min: 60, days: 1, commission: 0 }],
  ]);
  expect(await as(db, A.owner, async (run) => {
    await save(run, { commission: 9 });
    await pay(run, 700);
    await load(run, [row("mira.luar", 5000)]);
    return slips(run);
  })).toEqual([{ diamonds: 1000, live_min: 4800, days: 20, commission: 9 }]);
  await expect(as(db, A.manager, (run) => load(run, [row("x", 1)]))).rejects.toThrow(DENIED);
  await expect(as(db, A.owner, (run) => load(run, [row("x", 1)], B))).rejects.toThrow(DENIED);
  await expect(as(db, A.owner, (run) => load(run, [row("x", 1, 60, 32)]))).rejects.toThrow(/check constraint/);
});
