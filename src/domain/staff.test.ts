import { describe, expect, it } from "vitest";
import { investorCapital, investorCategories, investorProblem, parseInvestor } from "./investor";
import { buildStaffPayroll, computeStaffPay, countUnpaidStaff, EMPTY_STAFF_PAYSLIP, parseStaff, parseStaffPayslip, staffPaymentProblem, type Staff } from "./staff";
import { cash, debt } from "./test-helpers";

const person = (changes: Partial<Staff> = {}): Staff => ({
  id: "s1", code: "KR01", name: "WULAN", position: "Manager", division: "MANAGER", payType: "monthly", rate: 1000, status: "AKTIF", ...changes,
});
const pay = (staff: Partial<Staff>, input: object = {}) => computeStaffPay(person(staff), { ...EMPTY_STAFF_PAYSLIP, ...input });

describe("gaji karyawan", () => {
  it("gaji pokok sesuai cara digaji", () => {
    expect(pay({}).base).toBe(1000);
    expect(pay({}, { units: 5 }).base).toBe(1000);
    expect(pay({ payType: "daily", rate: 100 }, { units: 22 }).base).toBe(2200);
    expect(pay({ payType: "project", rate: 0 }).base).toBe(0);
    expect(pay({ payType: "project", rate: 0 }, { baseOverride: 750 }).base).toBe(750);
    expect(pay({}, { baseOverride: 0 }).base).toBe(0);
  });

  it("bonus ditambah, semua potongan dikurangi", () => {
    expect(pay({}, { extraBonus: 200, deduction: 50, advance: 100, tax: 25 })).toMatchObject({ gross: 1200, deductions: 175, net: 1025 });
  });

  it("menampilkan yang aktif, atau nonaktif yang punya slip", () => {
    const staff = [person(), person({ id: "s2", name: "BIMA", status: "NONAKTIF" }), person({ id: "s3", name: "ADI", status: "NONAKTIF" })];
    const slips = [{ staffId: "s2", month: "2026-12", input: EMPTY_STAFF_PAYSLIP, paid: null }];
    expect(buildStaffPayroll(staff, slips, []).map((r) => r.staff.name)).toEqual(["BIMA", "WULAN"]);
  });

  it("menghitung yang belum dibayar, kecuali yang bulan itu tidak punya proyek", () => {
    const staff = [person(), person({ id: "s2", payType: "project", rate: 0 }), person({ id: "s3", payType: "project", rate: 0 })];
    const slips = [{ staffId: "s3", month: "2026-12", input: { ...EMPTY_STAFF_PAYSLIP, baseOverride: 5 }, paid: null }];
    expect(countUnpaidStaff(buildStaffPayroll(staff, slips, []))).toBe(2);
  });

  it("menjelaskan kenapa belum bisa dibayar", () => {
    const debts = [debt({ kind: "advance", staffId: "s1", amount: 100 })];
    const problem = (staff: Partial<Staff>, input: object = {}) => {
      const [row] = buildStaffPayroll([person(staff)], [{ staffId: "s1", month: "2026-12", input: { ...EMPTY_STAFF_PAYSLIP, ...input }, paid: null }], debts);
      return row && staffPaymentProblem(row);
    };
    expect(problem({}, { advance: 100 })).toBe(null);
    expect(problem({}, { advance: 101 })).toMatch(/sisa kasbon/);
    expect(problem({}, { deduction: 1001 })).toMatch(/minus/);
    expect(problem({ payType: "daily" })).toMatch(/hari kerja/);
    expect(problem({ payType: "project" })).toMatch(/nilai proyek/);
  });

  it("memeriksa isian", () => {
    const form = { name: " WULAN  A ", position: "Manager", division: "MANAGER", payType: "monthly", rate: "3.000.000", status: "AKTIF" };
    expect(parseStaff(form)).toEqual({ ok: true, value: { ...form, name: "WULAN A", rate: 3_000_000 } });
    expect(parseStaff({ ...form, payType: "project", rate: "" })).toMatchObject({ value: { rate: 0 } });
    for (const wrong of [{ name: " " }, { division: "" }, { payType: "x" }, { rate: "" }, { rate: "1,5" }]) expect(parseStaff({ ...form, ...wrong }).ok).toBe(false);
    const slip = { baseOverride: "", units: "", extraBonus: "", deduction: "", tax: "", advance: "", note: "" };
    expect(parseStaffPayslip(slip)).toEqual({ ok: true, value: EMPTY_STAFF_PAYSLIP });
    expect(parseStaffPayslip({ ...slip, baseOverride: "0" })).toMatchObject({ value: { baseOverride: 0 } });
    expect(parseStaffPayslip({ ...slip, units: "32" }).ok).toBe(false);
  });
});

describe("modal investor", () => {
  const movements = [cash({ amount: 1000 }), cash({ type: "expense", amount: 400 })];

  it("sisa modal adalah uang masuk dikurangi yang sudah dikembalikan", () => {
    expect(investorCapital({ movements })).toEqual({ paidIn: 1000, returned: 400, remaining: 600 });
    expect(investorProblem(movements)).toBe(null);
    expect(investorProblem([...movements, cash({ type: "expense", amount: 601 })])).toMatch(/melebihi/);
  });

  it("hanya memakai kategori tertutup di luar laba rugi", () => {
    const category = (id: string, isSensitive: boolean, inProfitLoss: boolean) => ({ id, name: id, type: "income" as const, groupName: "", isSensitive, inProfitLoss });
    const all = [category("ok", true, false), category("a", false, false), category("b", true, true)];
    expect(investorCategories(all, "income").map((c) => c.id)).toEqual(["ok"]);
    expect(investorCategories(all, "expense")).toEqual([]);
  });

  it("nama wajib diisi", () => expect(parseInvestor({ name: " ", note: "", status: "AKTIF" }).ok).toBe(false));
});
