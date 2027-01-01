import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, B, createDatabase, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const DENIED = /permission denied|row-level security/;
const pay = (run: Run, amount: number, category = A.income, debt = A.debt) =>
  run(
    `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount, debt_id)
     values ($1, '2026-11-03', 'Bayar', $2, $3, $4) returning id`,
    [A.agency, category, amount, debt],
  );
const addCategory = async (run: Run, name: string, type: string, sensitive = true): Promise<string> => {
  const [row] = await run(
    `insert into public.cash_categories (agency_id, name, type, is_sensitive, in_profit_loss)
     values ($1, $2, $3, $4, false) returning id`,
    [A.agency, name, type, sensitive],
  );
  return String(row?.id);
};
const advance = { kind: "advance", host_id: A.host, party: "", issue_date: "2026-11-02", due_date: null, amount: 500, note: "", status: "AKTIF" };
const saveDebt = (run: Run, id: string | null, debt: object, wallet: string | null, category: string | null, agency = A.agency) =>
  run("select public.save_debt($1, $2, $3, $4, $5)", [agency, id, JSON.stringify(debt), wallet, category]);
const newAdvance = async (run: Run) => {
  const out = await addCategory(run, "Kasbon", "expense");
  const back = await addCategory(run, "Pelunasan", "income");
  await saveDebt(run, null, advance, A.bank, out);
  const [debt] = await run("select id from public.debts where kind = 'advance'");
  return { id: String(debt?.id), back };
};

describe("pembayaran", () => {
  it("boleh dicicil sampai lunas, tidak boleh lebih", async () => {
    await as(db, A.owner, async (run) => {
      await pay(run, 100);
      return pay(run, 200);
    });
    await expect(as(db, A.owner, async (run) => {
      await pay(run, 100);
      return pay(run, 201);
    })).rejects.toThrow(/melebihi/);
  });

  it("mengubah kas atau jumlah tagihan juga diperiksa", async () => {
    await expect(as(db, A.owner, async (run) => {
      const [row] = await pay(run, 100);
      return run("update public.cash_transactions set amount = 301 where id = $1", [row?.id]);
    })).rejects.toThrow(/melebihi/);
    await expect(as(db, A.owner, async (run) => {
      await pay(run, 100);
      return run("update public.debts set amount = 99 where id = $1", [A.debt]);
    })).rejects.toThrow(/melebihi/);
  });

  it("tagihan yang sudah dibayar tidak bisa dibatalkan, yang batal tidak bisa dibayar", async () => {
    const cancel = `update public.debts set status = 'BATAL' where id = '${A.debt}'`;
    await expect(as(db, A.owner, async (run) => {
      await pay(run, 1);
      return run(cancel);
    })).rejects.toThrow(/tidak bisa dibatalkan/);
    await expect(as(db, A.owner, async (run) => {
      await run(cancel);
      return pay(run, 1);
    })).rejects.toThrow(/tidak bisa dibatalkan/);
  });

  it("tidak bisa membayar tagihan agensi lain atau memindah pembayaran", async () => {
    await expect(as(db, A.owner, (run) => pay(run, 1, A.income, B.debt))).rejects.toThrow(/tidak ditemukan/);
    await expect(as(db, A.owner, (run) => run("update public.cash_transactions set debt_id = null"))).rejects.toThrow(DENIED);
  });
});

describe("kasbon", () => {
  it("mencatat uang keluar dari rekening yang dipilih", async () => {
    const rows = await as(db, A.owner, async (run) => {
      const { id } = await newAdvance(run);
      return run("select type, amount::int, wallet_id, description, payee from public.cash_transactions where debt_id = $1", [id]);
    });
    expect(rows).toEqual([{ type: "expense", amount: 500, wallet_id: A.bank, description: "P0002 ALYA", payee: "ALYA" }]);
  });

  it("mengubah jumlahnya ikut mengubah uang keluar, tapi tidak boleh di bawah yang sudah dibayar", async () => {
    const amount = await as(db, A.owner, async (run) => {
      const { id, back } = await newAdvance(run);
      await pay(run, 200, back, id);
      await saveDebt(run, id, { ...advance, amount: 700 }, null, null);
      return run("select amount::int from public.cash_transactions where debt_id = $1 and type = 'expense'", [id]);
    });
    expect(amount).toEqual([{ amount: 700 }]);
    await expect(as(db, A.owner, async (run) => {
      const { id, back } = await newAdvance(run);
      await pay(run, 200, back, id);
      return saveDebt(run, id, { ...advance, amount: 199 }, null, null);
    })).rejects.toThrow(/melebihi/);
  });

  it("uang keluarnya tidak bisa diubah sendiri dari Kas", async () => {
    await expect(as(db, A.owner, async (run) => {
      const { id } = await newAdvance(run);
      return run("update public.cash_transactions set amount = 1 where debt_id = $1", [id]);
    })).rejects.toThrow(/harus sama/);
  });

  it("menolak kategori yang terlihat manager atau masuk laba rugi", async () => {
    await expect(as(db, A.owner, async (run) => saveDebt(run, null, advance, A.bank, await addCategory(run, "X", "expense", false))))
      .rejects.toThrow(/hanya bisa dilihat owner/);
    await expect(as(db, A.owner, (run) => saveDebt(run, null, advance, A.bank, A.salary))).rejects.toThrow(/di luar laba rugi/);
  });

  it("gagal seluruhnya kalau bulannya sudah tutup buku", async () => {
    await expect(as(db, A.owner, async (run) => {
      await run("insert into public.monthly_closings (agency_id, month, closed_at) values ($1, '2026-11-01', now())", [A.agency]);
      return newAdvance(run);
    })).rejects.toThrow(/tutup buku/);
  });

  it("tidak bisa menunjuk host agensi lain", async () => {
    await expect(as(db, A.owner, (run) => saveDebt(run, null, { ...advance, host_id: B.host }, null, null))).rejects.toThrow(/foreign key/);
  });
});

describe("daftar tagihan", () => {
  const list = (run: Run, since: string) => run("select code from public.debts_since($1, $2) order by code", [A.agency, since]);

  it("yang belum lunas selalu muncul, yang lunas mengikuti tanggal", async () => {
    expect(await as(db, A.owner, (run) => list(run, "2027-01-01"))).toEqual([{ code: "P0001" }]);
    const paid = (since: string) =>
      as(db, A.owner, async (run) => {
        await pay(run, 300);
        return list(run, since);
      });
    expect(await paid("2026-11-01")).toEqual([{ code: "P0001" }]);
    expect(await paid("2027-01-01")).toEqual([]);
  });
});

describe("pencairan", () => {
  const add = (run: Run, category: string, month: string | null = "2026-11-01") =>
    run(
      `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount, payout_month, payout_usd, payout_kind)
       values ($1, '2026-12-04', 'Cair', $2, 60000, $3, 3.5, 'gift')`,
      [A.agency, category, month],
    );

  it("dihitung ke bulan live, bukan bulan uangnya masuk", async () => {
    const rows = await as(db, A.owner, async (run) => {
      await add(run, A.income);
      return run(
        `select month::text, live_usd::text, paid_usd::text, paid_amount::int from public.payout_totals($1, '2026-10-01', '2026-12-01')`,
        [A.agency],
      );
    });
    expect(rows).toEqual([{ month: "2026-11-01", live_usd: "4.00", paid_usd: "3.50", paid_amount: 60000 }]);
  });

  it("menolak uang keluar dan USD tanpa bulan", async () => {
    await expect(as(db, A.owner, (run) => add(run, A.salary))).rejects.toThrow(/uang masuk/);
    await expect(as(db, A.owner, (run) => add(run, A.income, null))).rejects.toThrow(/check constraint/);
  });

  it("isi nota mengikuti hak akses kasnya dan bentuknya diperiksa", async () => {
    const save = (run: Run, id: string, items: unknown) =>
      run("update public.cash_transactions set items = $2 where id = $1 returning items", [id, JSON.stringify(items)]);
    const items = [{ name: "Kertas", qty: 2, price: 1000 }];
    expect(await as(db, A.owner, (run) => save(run, A.salaryPaid, items))).toEqual([{ items }]);
    expect(await as(db, A.manager, (run) => save(run, A.salaryPaid, items))).toEqual([]);
    expect(await as(db, B.owner, (run) => save(run, A.salaryPaid, items))).toEqual([]);
    await expect(as(db, A.owner, (run) => save(run, A.salaryPaid, { name: "x" }))).rejects.toThrow(/check constraint/);
    await expect(as(db, A.owner, (run) => save(run, A.salaryPaid, Array(51).fill(items[0])))).rejects.toThrow(/check constraint/);
  });

  it("banyak tarikan dalam satu perintah punya kode berbeda, dan satu yang ditolak membatalkan semuanya", async () => {
    const addMany = (run: Run, second: string) =>
      run(
        `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount, payout_month, payout_kind, payout_account_id)
         values ($1, '2026-12-06', 'Banyak', $2, 100, '2026-12-01', 'gift', $3), ($1, '2026-12-06', 'Banyak', $2, 200, '2026-12-01', 'gift', $4) returning code`,
        [A.agency, A.income, A.account, second],
      );
    const codes = await as(db, A.owner, (run) => addMany(run, A.secondAccount));
    expect(new Set(codes.map((row) => row.code)).size).toBe(2);
    // Akun milik agensi lain ditolak.
    await expect(as(db, A.owner, (run) => addMany(run, B.account))).rejects.toThrow();
  });

  it("komisi agensi tidak ikut dibandingkan dengan hasil gift, dan tidak punya akun", async () => {
    const commission = (run: Run, month: string | null, accountId: string | null = null, kind = "commission", gross: number | null = null) =>
      run(
        `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount, payout_month, payout_kind, payout_account_id, payout_gross)
         values ($1, '2026-12-05', 'TikTok', $2, 9000, $3, $4, $5, $6)`,
        [A.agency, A.income, month, kind, accountId, gross],
      );
    const rows = await as(db, A.owner, async (run) => {
      await add(run, A.income);
      await commission(run, "2026-11-01");
      await commission(run, "2026-11-01", A.account, "gift", 9500);
      await commission(run, "2026-11-01", A.account, "sosbuzz");
      return run("select paid_amount::int, paid_gross::int from public.payout_totals($1, '2026-11-01', '2026-11-01')", [A.agency]);
    });
    expect(rows).toEqual([{ paid_amount: 69000, paid_gross: 69500 }]);
    await expect(as(db, A.owner, (run) => commission(run, "2026-11-01", null, "gift", 8999))).rejects.toThrow(/payout_gross_covers_amount/);
    await expect(as(db, A.owner, (run) => commission(run, null))).rejects.toThrow(/check constraint/);
    await expect(as(db, A.owner, (run) => commission(run, "2026-11-01", A.account))).rejects.toThrow(/check constraint/);
    await expect(as(db, A.owner, (run) => commission(run, "2026-11-01", B.account, "gift"))).rejects.toThrow(/foreign key/);
  });

  it("agensi lain tidak terbaca", async () => {
    const sql = "select * from public.payout_totals($1, '2026-10-01', '2026-12-01')";
    expect(await as(db, A.owner, (run) => run(sql, [B.agency]))).toEqual([]);
  });
});

describe("hak akses", () => {
  it("manager tidak bisa membaca, menambah, mengubah, atau membayar tagihan", async () => {
    expect(await as(db, A.manager, (run) => run("select * from public.debts"))).toEqual([]);
    expect(await as(db, A.manager, (run) => run("select * from public.debts_since($1, '2020-01-01')", [A.agency]))).toEqual([]);
    expect(await as(db, A.manager, (run) => run("update public.debts set amount = 1 returning id"))).toEqual([]);
    const debt = { ...advance, kind: "payable", host_id: null, party: "X" };
    await expect(as(db, A.manager, (run) => saveDebt(run, null, debt, null, null))).rejects.toThrow(DENIED);
    await expect(as(db, A.manager, (run) => pay(run, 1))).rejects.toThrow(/tidak ditemukan/);
  });

  it("owner tidak bisa menyentuh tagihan agensi lain, dan tidak ada yang bisa menghapus", async () => {
    const debt = { ...advance, kind: "payable", host_id: null, party: "X" };
    await expect(as(db, A.owner, (run) => saveDebt(run, null, debt, null, null, B.agency))).rejects.toThrow(DENIED);
    await expect(as(db, A.owner, (run) => saveDebt(run, B.debt, debt, null, null))).rejects.toThrow(/tidak ditemukan/);
    await expect(as(db, A.owner, (run) => run("delete from public.debts"))).rejects.toThrow(DENIED);
  });
});
