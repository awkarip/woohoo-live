import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, as, B, createDatabase, type Run } from "./database";

let db: PGlite;
beforeAll(async () => {
  db = await createDatabase();
}, 60_000);
afterAll(() => db.close());

const DENIED = /permission denied|row-level security/;
const addCategory = async (run: Run, name: string, type: string, sensitive = true, inProfitLoss = false) => {
  const [row] = await run(
    "insert into public.cash_categories (agency_id, name, type, is_sensitive, in_profit_loss) values ($1, $2, $3, $4, $5) returning id",
    [A.agency, name, type, sensitive, inProfitLoss],
  );
  return String(row?.id);
};

describe("gaji karyawan", () => {
  const save = (run: Run, input: object = {}, x = A) =>
    run("select public.save_staff_payslip($1, $2, '2026-11-01', $3)", [
      x.agency, x.staff, JSON.stringify({ base_override: null, units: 0, extra_bonus: 0, deduction: 0, tax: 0, advance: 0, note: "", ...input }),
    ]);
  const pay = (run: Run, net: number, advance = 0, category: string | null = null, repayments: object[] = []) =>
    run("select public.pay_payslip($1, null, $2, '2026-11-01', '2026-12-01', $3, 'Gaji Nov 2026 WULAN', $4, $5, $6, $7)", [
      A.agency, A.staff, JSON.stringify({ amounts: { net, advance } }), A.bank, A.salary, category, JSON.stringify(repayments),
    ]);

  it("mencatat kas atas nama karyawan dan mengunci slip", async () => {
    expect(await as(db, A.owner, async (run) => {
      await pay(run, 700);
      return run("select type, amount::int, payee from public.cash_transactions where payslip_id is not null");
    })).toEqual([{ type: "expense", amount: 700, payee: "WULAN" }]);
    await expect(as(db, A.owner, async (run) => {
      await pay(run, 700);
      return save(run, { extra_bonus: 1 });
    })).rejects.toThrow(/sudah dibayar/);
    await expect(as(db, A.owner, async (run) => {
      await pay(run, 700);
      return pay(run, 700);
    })).rejects.toThrow(/sudah dibayar/);
  });

  it("kasbon karyawan dibuat atas namanya, lalu dipotong dari gajinya", async () => {
    const result = await as(db, A.owner, async (run) => {
      const [out, back] = [await addCategory(run, "Kasbon", "expense"), await addCategory(run, "Pelunasan", "income")];
      const debt = { kind: "advance", staff_id: A.staff, party: "", issue_date: "2026-11-02", amount: 300, note: "", status: "AKTIF" };
      await run("select public.save_debt($1, null, $2, $3, $4)", [A.agency, JSON.stringify(debt), A.bank, out]);
      const [row] = await run("select id from public.debts where staff_id = $1", [A.staff]);
      await save(run, { advance: 100 });
      await pay(run, 600, 100, back, [{ debt_id: row?.id, amount: 100 }]);
      return run("select type, amount::int, payee from public.cash_transactions where debt_id = $1 order by type", [row?.id]);
    });
    expect(result).toEqual([{ type: "expense", amount: 300, payee: "WULAN" }, { type: "income", amount: 100, payee: "WULAN" }]);
  });

  it("slip dan kasbon tidak bisa milik host dan karyawan sekaligus", async () => {
    await expect(as(db, A.owner, (run) =>
      run("insert into public.payslips (agency_id, host_id, staff_id, month) values ($1, $2, $3, '2026-11-01')", [A.agency, A.host, A.staff]),
    )).rejects.toThrow(/payslips_one_person/);
    await expect(as(db, A.owner, (run) =>
      run("insert into public.debts (agency_id, kind, issue_date, amount) values ($1, 'advance', '2026-11-01', 1)", [A.agency]),
    )).rejects.toThrow(/debts_person/);
  });

  it("manager tidak melihat karyawan dan investor, agensi lain juga tidak", async () => {
    for (const table of ["staff", "investors"]) {
      expect(await as(db, A.manager, (run) => run(`select * from public.${table}`)), table).toEqual([]);
      expect(await as(db, A.owner, (run) => run(`select * from public.${table}`)), table).toHaveLength(1);
      const add = `insert into public.${table} (agency_id, name${table === "staff" ? ", pay_type" : ""}) values`;
      const values = (agency: string) => `${add} ('${agency}', 'X'${table === "staff" ? ", 'monthly'" : ""})`;
      await expect(as(db, A.manager, (run) => run(values(A.agency)))).rejects.toThrow(DENIED);
      await expect(as(db, A.owner, (run) => run(values(B.agency)))).rejects.toThrow(DENIED);
    }
    await expect(as(db, A.manager, (run) => save(run))).rejects.toThrow(DENIED);
    await expect(as(db, A.owner, (run) => save(run, {}, B))).rejects.toThrow(DENIED);
  });
});

describe("modal investor", () => {
  const move = (run: Run, category: string, amount: number, investor = A.investor) =>
    run(
      `insert into public.cash_transactions (agency_id, transaction_date, description, category_id, amount, investor_id)
       values ($1, '2026-11-05', 'Modal', $2, $3, $4)`,
      [A.agency, category, amount, investor],
    );

  it("bisa dikembalikan sebagian, tapi tidak melebihi modalnya", async () => {
    const attempt = (returned: number) =>
      as(db, A.owner, async (run) => {
        const [capital, back] = [await addCategory(run, "Modal", "income"), await addCategory(run, "Kembali", "expense")];
        await move(run, capital, 1000);
        await move(run, back, returned);
      });
    await attempt(1000);
    await expect(attempt(1001)).rejects.toThrow(/melebihi/);
  });

  it("menolak kategori yang masuk laba rugi atau terlihat manager", async () => {
    for (const [sensitive, inProfitLoss] of [[false, false], [true, true]] as const) {
      await expect(as(db, A.owner, async (run) =>
        move(run, await addCategory(run, "Salah", "income", sensitive, inProfitLoss), 1),
      )).rejects.toThrow(/di luar laba rugi/);
    }
  });

  it("manager dan agensi lain tidak bisa mencatat atas nama investor", async () => {
    await expect(as(db, A.manager, (run) => move(run, A.income, 1))).rejects.toThrow(/Investor tidak ditemukan/);
    await expect(as(db, A.owner, async (run) => move(run, await addCategory(run, "Modal", "income"), 1, B.investor))).rejects.toThrow(/Investor/);
  });
});

describe("foto nota", () => {
  const upload = (run: Run, agency: string, cash: string) =>
    run("insert into storage.objects (bucket_id, name) values ('receipts', $1) returning name", [`${agency}/${cash}/foto.jpg`]);
  const plainCash = async (run: Run) => String((await run("select id from public.cash_transactions where description = 'Setoran'"))[0]?.id);

  it("manager bisa melampirkan nota di kas biasa", async () => {
    expect(await as(db, A.manager, async (run) => {
      const id = await plainCash(run);
      await upload(run, A.agency, id);
      await run("update public.cash_transactions set receipt_path = $1 where id = $2", [`${A.agency}/${id}/foto.jpg`, id]);
      return run("select count(*)::int as total from storage.objects");
    })).toEqual([{ total: 1 }]);
  });

  it("nota gaji tertutup untuk manager dan agensi lain", async () => {
    await expect(as(db, A.manager, (run) => upload(run, A.agency, A.salaryPaid))).rejects.toThrow(DENIED);
    await expect(as(db, A.owner, (run) => upload(run, B.agency, B.salaryPaid))).rejects.toThrow(DENIED);
    await db.query("insert into storage.objects (bucket_id, name) values ('receipts', $1)", [`${A.agency}/${A.salaryPaid}/foto.jpg`]);
    try {
      const read = (user: string) => as(db, user, (run) => run("select name from storage.objects"));
      expect([await read(A.manager), await read(B.owner)]).toEqual([[], []]);
      expect(await read(A.owner)).toHaveLength(1);
    } finally {
      await db.exec("delete from storage.objects");
    }
  });

  it("transaksi tidak bisa menunjuk foto milik transaksi lain, dan foto tidak bisa dihapus", async () => {
    await expect(as(db, A.manager, async (run) =>
      run("update public.cash_transactions set receipt_path = $1 where id = $2", [`${A.agency}/${A.salaryPaid}/foto.jpg`, await plainCash(run)]),
    )).rejects.toThrow(/cash_receipt_path/);
    expect(await as(db, A.manager, async (run) => {
      await upload(run, A.agency, await plainCash(run));
      return run("delete from storage.objects returning name");
    })).toEqual([]);
  });
});

it("owner mengisi divisi karyawan, dan hanya divisi yang dikenal", async () => {
  const set = (run: Run, division: string) => run("update public.staff set division = $1 where id = $2 returning division", [division, A.staff]);
  expect(await as(db, A.owner, (run) => set(run, "TIM PRODUKSI"))).toEqual([{ division: "TIM PRODUKSI" }]);
  expect(await as(db, A.manager, (run) => set(run, "MANAGER"))).toEqual([]);
  await expect(as(db, A.owner, (run) => set(run, "GUDANG"))).rejects.toThrow(/check constraint/);
});
