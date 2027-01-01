import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, asImport, B, createDatabase, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const DENIED = /permission denied|row-level security/;
const addCash = (run: Run, wallet: string | null, date = "2026-11-03") =>
  run(
    `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount, wallet_id)
     values ($1, $2, 'Setoran', $3, 70, $4) returning wallet_id`,
    [A.agency, date, A.income, wallet],
  );
/** Impor wajib menyebut tipe. Pengguna tidak boleh mengisinya. */
const importCash = (run: Run, wallet: string | null) =>
  run(
    `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, type, amount, wallet_id)
     values ($1, '2026-11-03', 'Setoran', $2, 'income', 70, $3) returning wallet_id`,
    [A.agency, A.income, wallet],
  );
const addTransfer = (run: Run, from: string, to: string, date = "2026-11-03", agency = A.agency) =>
  run(
    `insert into public.wallet_transfers (agency_id, transfer_date, from_wallet_id, to_wallet_id, amount)
     values ($1, $2, $3, $4, 10) returning code`,
    [agency, date, from, to],
  );
const mainWallet = async (run: Run): Promise<string> => {
  const [row] = await run("select id from public.wallets where is_default and agency_id = $1", [A.agency]);
  return String(row?.id);
};
const balances = (run: Run, month: string, agency = A.agency) =>
  run(
    `select w.name, b.balance::int from public.wallet_balances_for($1, $2) b
     join public.wallets w on w.id = b.wallet_id order by w.is_default desc`,
    [agency, month],
  );

describe("rekening", () => {
  it("agensi baru langsung punya rekening utama, dan kas tanpa rekening masuk ke sana", async () => {
    const [cash, main] = await as(db, A.owner, async (run) => [(await addCash(run, null))[0]?.wallet_id, await mainWallet(run)]);
    expect(cash).toBe(main);
  });

  it("impor yang tidak mengenal rekening tetap masuk", async () => {
    const [cash, main] = await asImport(db, async (run) => [(await importCash(run, null))[0]?.wallet_id, await mainWallet(run)]);
    expect(cash).toBe(main);
  });

  it("rekening utama tidak bisa dinonaktifkan atau dipindah", async () => {
    const off = as(db, A.owner, (run) => run("update public.wallets set status = 'NONAKTIF' where is_default"));
    await expect(off).rejects.toThrow(/check constraint/);
    await expect(as(db, A.owner, (run) => run("update public.wallets set is_default = false"))).rejects.toThrow(DENIED);
  });

  it("rekening nonaktif menolak kas baru, tapi kas lamanya masih bisa diperbaiki", async () => {
    const disable = `update public.wallets set status = 'NONAKTIF' where id = '${A.bank}'`;
    await expect(as(db, A.owner, async (run) => {
      await run(disable);
      return addCash(run, A.bank);
    })).rejects.toThrow(/rekening yang aktif/);
    const edited = await as(db, A.owner, async (run) => {
      await addCash(run, A.bank);
      await run(disable);
      return run("update public.cash_transactions set amount = 71 where wallet_id = $1 returning amount::int", [A.bank]);
    });
    expect(edited).toEqual([{ amount: 71 }]);
  });

  it("kas dan transfer tidak bisa menunjuk rekening agensi lain", async () => {
    await expect(as(db, A.owner, (run) => addCash(run, B.bank))).rejects.toThrow(/rekening yang aktif/);
    await expect(as(db, A.owner, (run) => addTransfer(run, A.bank, B.bank))).rejects.toThrow(/rekening yang aktif/);
    await expect(asImport(db, (run) => importCash(run, B.bank))).rejects.toThrow(/foreign key/);
    await expect(asImport(db, (run) => addTransfer(run, A.bank, B.bank))).rejects.toThrow(/foreign key/);
  });
});

describe("transfer", () => {
  it("mendapat kode sendiri dan menolak rekening yang sama", async () => {
    expect(await as(db, A.owner, async (run) => addTransfer(run, A.bank, await mainWallet(run)))).toEqual([{ code: "T0002" }]);
    await expect(as(db, A.owner, (run) => addTransfer(run, A.bank, A.bank))).rejects.toThrow(/harus berbeda/);
  });

  it("ditolak di bulan yang sudah tutup buku", async () => {
    const closed = as(db, A.owner, async (run) => {
      await run("insert into public.monthly_closings (agency_id, month, closed_at) values ($1, '2026-11-01', now())", [A.agency]);
      return addTransfer(run, A.bank, await mainWallet(run));
    });
    await expect(closed).rejects.toThrow(/tutup buku/);
  });

  it("tercatat di log", async () => {
    const logs = await as(db, A.owner, async (run) => {
      await addTransfer(run, A.bank, await mainWallet(run));
      return run("select action from public.audit_logs where table_name = 'wallet_transfers' and actor_id is not null");
    });
    expect(logs).toEqual([{ action: "INSERT" }]);
  });
});

describe("saldo rekening", () => {
  it("menghitung saldo awal, kas, dan transfer sebelum bulan itu", async () => {
    // 100 + 5000 - 2000 di rekening utama, lalu 40 dipindah ke bank.
    expect(await as(db, A.owner, (run) => balances(run, "2026-11-01"))).toEqual([
      { name: "Kas Utama", balance: 3060 },
      { name: "Bank Contoh", balance: 40 },
    ]);
    expect(await as(db, A.owner, (run) => balances(run, "2026-10-01"))).toEqual([
      { name: "Kas Utama", balance: 100 },
      { name: "Bank Contoh", balance: 0 },
    ]);
    expect(await as(db, A.owner, (run) => balances(run, "2026-09-01"))).toEqual([]);
  });

  it("jumlahnya selalu sama dengan saldo agensi", async () => {
    const [row] = await as(db, A.owner, async (run) => {
      await addCash(run, A.bank);
      return run(
        `select (select sum(balance) from public.wallet_balances_for($1, '2026-12-01'))::int as wallets,
           public.opening_balance_for($1, '2026-12-01')::int as total`,
        [A.agency],
      );
    });
    expect(row).toEqual({ wallets: 3170, total: 3170 });
  });

  it("agensi lain tidak terbaca", async () => {
    expect(await as(db, A.owner, (run) => balances(run, "2026-11-01", B.agency))).toEqual([]);
  });
});

describe("manager", () => {
  it("melihat nama rekening dan memakainya di kas", async () => {
    const names = await as(db, A.manager, async (run) => {
      await addCash(run, A.bank);
      return run("select name from public.wallets order by name");
    });
    expect(names).toEqual([{ name: "Bank Contoh" }, { name: "Kas Utama" }]);
  });

  it("tidak melihat transfer dan saldo", async () => {
    expect(await as(db, A.manager, (run) => run("select * from public.wallet_transfers"))).toEqual([]);
    expect(await as(db, A.manager, (run) => balances(run, "2026-11-01"))).toEqual([]);
  });

  it("tidak bisa menambah atau mengubah rekening dan transfer", async () => {
    const add = `insert into public.wallets (agency_id, name, type) values ('${A.agency}', 'X', 'bank')`;
    await expect(as(db, A.manager, (run) => run(add))).rejects.toThrow(DENIED);
    await expect(as(db, A.manager, async (run) => addTransfer(run, A.bank, await mainWallet(run)))).rejects.toThrow(DENIED);
    expect(await as(db, A.manager, (run) => run("update public.wallets set name = 'X' returning id"))).toEqual([]);
    expect(await as(db, A.manager, (run) => run("update public.wallet_transfers set amount = 1 returning id"))).toEqual([]);
  });
});

describe("owner agensi lain", () => {
  it("tidak bisa menambah atau mengubah rekening dan transfer", async () => {
    const add = `insert into public.wallets (agency_id, name, type) values ('${B.agency}', 'X', 'bank')`;
    await expect(as(db, A.owner, (run) => run(add))).rejects.toThrow(DENIED);
    await expect(as(db, A.owner, (run) => addTransfer(run, B.bank, A.bank, "2026-11-03", B.agency))).rejects.toThrow();
    const rename = (table: string, id: string, set: string) =>
      as(db, A.owner, (run) => run(`update public.${table} set ${set} where id = $1 returning id`, [id]));
    expect(await rename("wallets", B.bank, "name = 'X'")).toEqual([]);
    expect(await rename("wallet_transfers", B.transfer, "amount = 1")).toEqual([]);
  });

  it("menghapus rekening dan transfer ditolak", async () => {
    await expect(as(db, A.owner, (run) => run("delete from public.wallets"))).rejects.toThrow(DENIED);
    await expect(as(db, A.owner, (run) => run("delete from public.wallet_transfers"))).rejects.toThrow(DENIED);
  });
});
