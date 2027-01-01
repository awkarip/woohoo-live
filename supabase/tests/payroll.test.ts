import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, B, createDatabase, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const DENIED = /permission denied|row-level security/;
const INPUT = { base_override: null, saweria: 0, extra_bonus: 0, tax: 0, advance: 0, note: "" };
const save = (run: Run, input: object = {}, x = A) =>
  run("select public.save_payslip($1, $2, '2026-11-01', $3)", [x.agency, x.host, JSON.stringify({ ...INPUT, ...input })]);

interface Payment {
  net?: number;
  advance?: number;
  category?: string;
  repayCategory?: string | null;
  repayments?: { debt_id: string; amount: number }[];
}
const pay = (run: Run, { net = 900, advance = 0, category = A.salary, repayCategory = null, repayments = [] }: Payment = {}) =>
  run("select public.pay_payslip($1, $2, null, '2026-11-01', '2026-12-01', $3, 'Gaji Nov 2026', $4, $5, $6, $7)", [
    A.agency, A.host, JSON.stringify({ amounts: { net, advance } }), A.bank, category, repayCategory, JSON.stringify(repayments),
  ]);
const addAdvance = async (run: Run, host = A.host) => {
  const [category] = await run(
    `insert into public.cash_categories (agency_id, name, type, is_sensitive, in_profit_loss)
     values ($1, 'Pelunasan', 'income', true, false) returning id`,
    [A.agency],
  );
  const [debt] = await run(
    "insert into public.debts (agency_id, kind, host_id, issue_date, amount) values ($1, 'advance', $2, '2026-11-01', 500) returning id",
    [A.agency, host],
  );
  return { repayCategory: String(category?.id), debt: String(debt?.id) };
};
const slipCash = (run: Run) =>
  run("select type, amount::int, payee, reference from public.cash_transactions where payslip_id is not null order by type");

describe("membayar gaji", () => {
  it("mencatat uang keluar dan mengunci slipnya", async () => {
    expect(await as(db, A.owner, async (run) => {
      await pay(run);
      return slipCash(run);
    })).toEqual([{ type: "expense", amount: 900, payee: "ALYA", reference: "G0002" }]);
    await expect(as(db, A.owner, async (run) => {
      await pay(run);
      return save(run, { extra_bonus: 1 });
    })).rejects.toThrow(/sudah dibayar/);
    await expect(as(db, A.owner, async (run) => {
      await pay(run);
      return pay(run);
    })).rejects.toThrow(/sudah dibayar/);
  });

  it("potongan kasbon melunasi kasbon, dan saldo hanya berkurang sebesar gaji bersih", async () => {
    const result = await as(db, A.owner, async (run) => {
      const { repayCategory, debt } = await addAdvance(run);
      await save(run, { advance: 200 });
      await pay(run, { advance: 200, repayCategory, repayments: [{ debt_id: debt, amount: 200 }] });
      return { cash: await slipCash(run), debt: await run("select sum(amount)::int as paid from public.cash_transactions where debt_id = $1", [debt]) };
    });
    expect(result.cash.map((t) => [t.type, t.amount])).toEqual([["expense", 1100], ["income", 200]]);
    expect(result.debt).toEqual([{ paid: 200 }]);
  });

  it("menolak potongan yang tidak cocok, melebihi kasbon, atau milik host lain", async () => {
    const attempt = (advance: number, repaid: number, host = A.host) =>
      as(db, A.owner, async (run) => {
        const { repayCategory, debt } = await addAdvance(run, host);
        await save(run, { advance });
        return pay(run, { advance, repayCategory, repayments: [{ debt_id: debt, amount: repaid }] });
      });
    await expect(attempt(200, 100)).rejects.toThrow(/tidak cocok/);
    await expect(attempt(501, 501)).rejects.toThrow(/melebihi/);
    await expect(attempt(200, 200, A.secondHost)).rejects.toThrow(/bukan milik/);
  });

  it("menolak slip yang berubah setelah dihitung, gaji minus, dan kategori yang terlihat manager", async () => {
    await expect(as(db, A.owner, async (run) => {
      await save(run, { advance: 5 });
      return pay(run);
    })).rejects.toThrow(/baru saja diubah/);
    await expect(as(db, A.owner, (run) => pay(run, { net: -1 }))).rejects.toThrow(/tidak bisa dibayar/);
    await expect(as(db, A.owner, async (run) => {
      const [open] = await run(
        "insert into public.cash_categories (agency_id, name, type, is_sensitive) values ($1, 'Terbuka', 'expense', false) returning id",
        [A.agency],
      );
      return pay(run, { category: String(open?.id) });
    })).rejects.toThrow(/hanya bisa dilihat owner/);
  });

  it("gagal seluruhnya kalau bulan pembayarannya sudah tutup buku", async () => {
    await expect(as(db, A.owner, async (run) => {
      await run("insert into public.monthly_closings (agency_id, month, closed_at) values ($1, '2026-12-01', now())", [A.agency]);
      return pay(run);
    })).rejects.toThrow(/tutup buku/);
  });
});

describe("hak akses", () => {
  it("menyimpan ulang mengubah slip yang sama", async () => {
    expect(await as(db, A.owner, async (run) => {
      await save(run, { saweria: 1 });
      await save(run, { saweria: 2, base_override: 0 });
      return run("select saweria::int, base_override::int from public.payslips where host_id = $1", [A.host]);
    })).toEqual([{ saweria: 2, base_override: 0 }]);
  });

  it("manager tidak bisa membaca, mengisi, atau membayar", async () => {
    for (const table of ["payslips", "payroll_rules"]) {
      expect(await as(db, A.manager, (run) => run(`select * from public.${table}`)), table).toEqual([]);
    }
    await expect(as(db, A.manager, (run) => save(run))).rejects.toThrow(DENIED);
    await expect(as(db, A.manager, (run) => pay(run))).rejects.toThrow(DENIED);
    await expect(as(db, A.manager, (run) => run("select public.save_payroll_rules($1, '{}')", [A.agency]))).rejects.toThrow(DENIED);
    const [slip] = await as(db, A.owner, (run) => run("select id from public.payslips"));
    await expect(as(db, A.manager, (run) =>
      run(
        `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount, payslip_id)
         values ($1, '2026-12-01', 'x', $2, 1, $3)`,
        [A.agency, A.income, slip?.id],
      ),
    )).rejects.toThrow(/Slip gaji tidak ditemukan/);
  });

  it("owner tidak bisa menyentuh agensi lain, dan tidak ada yang bisa menghapus slip", async () => {
    await expect(as(db, A.owner, (run) => save(run, {}, B))).rejects.toThrow(DENIED);
    await expect(as(db, A.owner, (run) => run("select public.save_payroll_rules($1, '{}')", [B.agency]))).rejects.toThrow(DENIED);
    await expect(as(db, A.owner, (run) => run("delete from public.payslips"))).rejects.toThrow(DENIED);
  });
});
