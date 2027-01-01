import { describe, expect, it } from "vitest";
import { shiftMonth } from "@/domain/calendar";
import type { Viewer } from "@/data/viewer";
import { computePayslip, EMPTY_PAYSLIP } from "@/domain/payroll";
import { demoSource as queries } from "./source";

const ownerA: Viewer = { userId: "demo-owner", name: "A", role: "owner", agencyId: "demo-a", agencyName: "A" };
const managerA: Viewer = { ...ownerA, role: "manager" };
const ownerB: Viewer = { ...ownerA, agencyId: "demo-b" };

describe("pemisahan data", () => {
  it("dua agensi memakai kode yang sama, tapi datanya tidak tercampur", async () => {
    const month = await queries.getLatestMonth(ownerA);
    const read = async (viewer: Viewer) => [
      ...(await queries.listHosts(viewer)),
      ...(await queries.listAccounts(viewer)),
      ...(await queries.listCashCategories(viewer)),
      ...(await queries.listSessionsByMonth(viewer, month)),
      ...(await queries.listCashByMonth(viewer, month)),
    ];
    const [a, b] = [await read(ownerA), await read(ownerB)];
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
    expect(a.every((row) => row.id.startsWith("demo-a-"))).toBe(true);
    expect(b.every((row) => row.id.startsWith("demo-b-"))).toBe(true);
    expect((await queries.listHosts(ownerA))[0]?.code).toBe((await queries.listHosts(ownerB))[0]?.code);
  });

  it("agensi yang tidak dikenal ditolak", async () => {
    await expect(queries.listHosts({ ...ownerA, agencyId: "lain" })).rejects.toThrow("Agensi");
  });
});

describe("manager", () => {
  it("tidak menerima gaji dan saldo", async () => {
    // Bulan pertama selalu penuh, jadi pasti ada transaksi gaji tanggal 28.
    const month = await queries.getLatestMonth(ownerA);
    const months = [month, shiftMonth(month, -1)];
    const salary = (await queries.listCashCategories(ownerA)).filter((c) => c.isSensitive).map((c) => c.id);
    const cashOf = async (viewer: Viewer) =>
      (await Promise.all(months.map((m) => queries.listCashByMonth(viewer, m)))).flat();

    expect((await cashOf(ownerA)).some((t) => salary.includes(t.categoryId))).toBe(true);
    expect((await cashOf(managerA)).length).toBeGreaterThan(0);
    expect((await cashOf(managerA)).some((t) => salary.includes(t.categoryId))).toBe(false);
    expect((await queries.listCashCategories(managerA)).some((c) => c.isSensitive)).toBe(false);
    expect(await queries.getOpeningBalance(managerA, month)).toBe(null);
    expect(await queries.getOpeningBalance(ownerA, month)).not.toBe(null);
  });
});

describe("rekening di mode contoh", () => {
  it("jumlah saldo rekening sama dengan saldo agensi, dan tidak ada yang minus", async () => {
    const month = await queries.getLatestMonth(ownerA);
    const balances = [...(await queries.getWalletBalances(ownerA, month)).values()];
    expect(balances).toHaveLength(3);
    expect(balances.reduce((a, b) => a + b, 0)).toBe(await queries.getOpeningBalance(ownerA, month));
    expect(balances.every((balance) => balance >= 0)).toBe(true);
  });

  it("manager tidak menerima saldo dan transfer", async () => {
    const month = (await queries.getFirstBalance(ownerA))?.month ?? "";
    expect((await queries.listTransfersByMonth(ownerA, month)).length).toBeGreaterThan(0);
    expect(await queries.listTransfersByMonth(managerA, month)).toEqual([]);
    expect((await queries.getWalletBalances(managerA, month)).size).toBe(0);
  });

  it("menolak rekening agensi lain, nama ganda, dan menonaktifkan rekening utama", async () => {
    const [mine] = await queries.listWallets(ownerA);
    const [other] = await queries.listWallets(ownerB);
    const transfer = { date: "2026-12-01", fromId: mine?.id ?? "", toId: other?.id ?? "", amount: 1, note: "" };
    expect((await queries.saveTransfer(ownerA, null, transfer)).ok).toBe(false);
    expect((await queries.saveWallet(ownerA, null, { name: "kas utama", type: "cash", status: "AKTIF" })).ok).toBe(false);
    expect((await queries.saveWallet(ownerA, mine?.id ?? "", { name: "Kas Utama", type: "cash", status: "NONAKTIF" })).ok).toBe(false);
  });
});

describe("tagihan di mode contoh", () => {
  const ALL = "2000-01-01";
  const input = { kind: "advance", hostId: null, staffId: null, party: "Staf", date: "2026-12-01", dueDate: null, amount: 500, note: "", status: "AKTIF" } as const;

  it("manager dan agensi lain tidak melihat tagihan", async () => {
    expect((await queries.listDebts(ownerA, ALL)).length).toBeGreaterThan(0);
    expect(await queries.listDebts(managerA, ALL)).toEqual([]);
    expect((await queries.listDebts(ownerB, ALL)).every((d) => d.id.startsWith("demo-b-"))).toBe(true);
  });

  it("kasbon mencatat uang keluar, ikut berubah, dan tidak bisa dibayar lebih", async () => {
    const [wallet] = await queries.listWallets(ownerA);
    const categories = await queries.listCashCategories(ownerA);
    const idOf = (name: string) => categories.find((c) => c.name === name)?.id ?? "";
    const newest = async () => (await queries.listDebts(ownerA, ALL)).at(-1);
    await queries.saveDebt(ownerA, null, input, { walletId: wallet?.id ?? "", categoryId: idOf("Kasbon") });
    const created = await newest();
    expect(created?.movements).toMatchObject([{ type: "expense", amount: 500, description: `${created?.code} Staf` }]);

    const payment = {
      date: "2026-12-02", categoryId: idOf("Pelunasan Kasbon"), walletId: wallet?.id ?? "", description: "x", qty: 1,
      amount: 300, payee: "", reference: "", note: "", payoutMonth: null, payoutUsd: null, payoutKind: null, payoutGross: null, payoutAccountId: null,
    };
    expect((await queries.payDebt(ownerA, created?.id ?? "", payment)).ok).toBe(true);
    expect((await queries.payDebt(ownerA, created?.id ?? "", payment)).ok).toBe(false);
    expect((await queries.saveDebt(ownerA, created?.id ?? "", { ...input, amount: 299 }, null)).ok).toBe(false);
    expect((await queries.saveDebt(ownerA, created?.id ?? "", { ...input, amount: 800 }, null)).ok).toBe(true);
    expect((await newest())?.movements.map((t) => t.amount)).toEqual([800, 300]);
  });
});

describe("menyimpan host di mode contoh", () => {
  it("menambah dengan kode berikutnya, mengubah, dan tidak menyentuh agensi lain", async () => {
    const before = await queries.listHosts(ownerB).then((hosts) => structuredClone(hosts));
    const input = { id: null, name: "MIRA", type: "TRAINING", status: "AKTIF", note: "" } as const;
    expect(await queries.saveHost(ownerA, input)).toEqual({ ok: true });
    const added = (await queries.listHosts(ownerA)).at(-1);
    expect(added).toMatchObject({ code: "H13", name: "MIRA" });

    await queries.saveHost(ownerA, { ...input, id: added?.id ?? null, status: "NONAKTIF", note: "Pindah kota" });
    expect((await queries.listHosts(ownerA)).at(-1)).toMatchObject({ code: "H13", status: "NONAKTIF", note: "Pindah kota" });
    expect(await queries.listHosts(ownerB)).toEqual(before);
  });

  it("tidak bisa mengubah host agensi lain", async () => {
    const [other] = await queries.listHosts(ownerB);
    const result = await queries.saveHost(ownerA, { id: other?.id ?? "", name: "X", type: "TRAINING", status: "AKTIF", note: "" });
    expect(result.ok).toBe(false);
  });
});

describe("gaji di mode contoh", () => {
  const month = "2026-01";

  it("manager tidak melihat aturan dan slip", async () => {
    await queries.savePayslip(ownerA, "demo-a-h1", month, EMPTY_PAYSLIP);
    expect(await queries.listPayslips(ownerA, month)).toHaveLength(1);
    expect(await queries.listPayslips(managerA, month)).toEqual([]);
    expect(await queries.getPayrollRules(managerA)).toBe(null);
    expect(await queries.getPayrollRules(ownerA)).not.toBe(null);
  });

  it("membayar mencatat kas, memotong kasbon, dan mengunci slip", async () => {
    const [debt] = (await queries.listDebts(ownerA, "9999-12-31")).filter((d) => d.kind === "advance");
    const rules = await queries.getPayrollRules(ownerA);
    if (!rules) throw new Error("Aturan gaji contoh kosong.");
    const amounts = computePayslip("KONTRAK", [], rules, { ...EMPTY_PAYSLIP, baseOverride: 5_000, advance: 1_000 });
    const payment = {
      hostId: "demo-a-h1", month, date: "2026-02-01", hostType: "KONTRAK" as const, amounts, description: "Gaji", walletId: "demo-a-w1",
      categoryId: "demo-a-c2", repayCategoryId: "demo-a-c8", repayments: [{ debtId: debt?.id ?? "", amount: 1_000 }],
    };
    expect(await queries.payPayslip(ownerA, payment)).toEqual({ ok: true });
    expect((await queries.listCashByMonth(ownerA, "2026-02")).map((t) => [t.type, t.amount])).toEqual([["expense", 5_000], ["income", 1_000]]);
    expect(await queries.listPayslips(ownerA, month)).toMatchObject([{ paid: { cashNet: 4_000, amounts: { net: 4_000 } } }]);
    expect((await queries.payPayslip(ownerA, payment)).ok).toBe(false);
    expect((await queries.savePayslip(ownerA, "demo-a-h1", month, EMPTY_PAYSLIP)).ok).toBe(false);
  });
});

describe("verifikasi dan tutup buku di mode contoh", () => {
  const review = { result: "approved", note: "" } as const;

  it("hanya owner yang memeriksa, dan perubahan menghapus hasilnya", async () => {
    const month = await queries.getLatestMonth(ownerB);
    const find = async () => (await queries.listSessionsByMonth(ownerB, month)).find((s) => s.status === "HADIR");
    const session = await find();
    if (!session) throw new Error("Sesi contoh kosong.");
    expect((await queries.reviewSessions({ ...ownerB, role: "manager" }, [session.id], review)).ok).toBe(false);
    expect((await queries.reviewSessions(ownerB, [session.id], review)).ok).toBe(true);
    expect((await find())?.review).toEqual(review);
    await queries.updateSession(ownerB, session.id, session);
    expect((await find())?.review).toBe(null);
  });

  it("menambah banyak kas sekaligus, dan satu yang ditolak membatalkan semuanya", async () => {
    const month = (await queries.getFirstBalance(ownerB))?.month ?? "";
    const [cash] = await queries.listCashByMonth(ownerB, month);
    if (!cash) throw new Error("Kas contoh kosong.");
    const count = async () => (await queries.listCashByMonth(ownerB, month)).length;
    const before = await count();
    expect((await queries.addCash(ownerB, [cash, { ...cash, walletId: "asing" }])).ok).toBe(false);
    expect(await count()).toBe(before);
    expect(await queries.addCash(ownerB, [cash, cash])).toEqual({ ok: true });
    const after = await queries.listCashByMonth(ownerB, month);
    expect(after.length).toBe(before + 2);
    expect(new Set(after.map((t) => t.code)).size).toBe(after.length);
  });

  it("jenis kas lama baru berubah kalau sengaja dibetulkan", async () => {
    const month = (await queries.getFirstBalance(ownerB))?.month ?? "";
    const cash = (await queries.listCashByMonth(ownerB, month)).find((t) => t.type === "expense" && !t.debtId && !t.investorId);
    if (!cash) throw new Error("Kas contoh kosong.");
    const typeNow = async () => (await queries.listCashByMonth(ownerB, month)).find((t) => t.id === cash.id)?.type;
    cash.type = "income";
    await queries.saveCash(ownerB, cash.id, cash);
    expect(await typeNow()).toBe("income");
    await queries.saveCash(ownerB, cash.id, cash, "expense");
    expect(await typeNow()).toBe("expense");
  });

  it("bulan yang ditutup menolak perubahan sampai dibuka lagi", async () => {
    const month = (await queries.getFirstBalance(ownerB))?.month ?? "";
    const [cash] = await queries.listCashByMonth(ownerB, month);
    if (!cash) throw new Error("Kas contoh kosong.");
    expect((await queries.closeMonth({ ...ownerB, role: "manager" }, month)).ok).toBe(false);
    expect(await queries.closeMonth(ownerB, month)).toEqual({ ok: true });
    expect(await queries.listClosings(ownerB)).toMatchObject([{ month, balance: await queries.getOpeningBalance(ownerB, shiftMonth(month, 1)) }]);
    expect(await queries.listClosings({ ...ownerB, role: "manager" })).toEqual([]);
    expect(await queries.isMonthClosed({ ...ownerB, role: "manager" }, month)).toBe(true);
    const inputs = { ...cash, payoutMonth: null, payoutUsd: null, payoutKind: null, payoutGross: null, payoutAccountId: null };
    expect(await queries.saveCash(ownerB, null, inputs)).toMatchObject({ error: expect.stringMatching(/tutup buku/) });
    expect((await queries.saveRate(ownerB, { month, rate: 1 })).ok).toBe(false);
    expect(await queries.reopenMonth(ownerB, month)).toEqual({ ok: true });
    expect((await queries.saveCash(ownerB, cash.id, inputs)).ok).toBe(true);
  });
});

describe("karyawan, investor, dan nota", () => {
  it("karyawan dan investor kosong untuk manager", async () => {
    expect([await queries.listStaff(managerA), await queries.listInvestors(managerA)]).toEqual([[], []]);
    expect((await queries.listStaff(ownerA)).length).toBeGreaterThan(0);
    expect((await queries.listInvestors(ownerA))[0]?.movements).toHaveLength(1);
  });

  it("nama karyawan yang sama ditolak", async () => {
    const [person] = await queries.listStaff(ownerA);
    if (!person) throw new Error("Data contoh kosong.");
    expect((await queries.saveStaff(ownerA, null, person)).ok).toBe(false);
    expect((await queries.saveStaff(ownerA, person.id, person)).ok).toBe(true);
  });

  it("nota kas sensitif tertutup untuk manager", async () => {
    const movement = (await queries.listInvestors(ownerA))[0]?.movements[0];
    if (!movement) throw new Error("Data contoh kosong.");
    const photo = new Uint8Array([0xff, 0xd8, 0xff]);
    expect((await queries.saveReceipt(managerA, movement.id, photo)).ok).toBe(false);
    expect((await queries.saveReceipt(ownerA, movement.id, photo)).ok).toBe(true);
    expect(await queries.getReceipt(ownerA, movement.id)).toEqual(photo);
    expect(await queries.getReceipt(managerA, movement.id)).toBe(null);
  });
});

describe("absensi di mode contoh", () => {
  const RANGE = ["2000-01-01", "2100-01-01"] as const;

  it("manager hanya melihat absensi host, tanpa mesin dan PIN karyawan", async () => {
    expect((await queries.listPins(ownerA)).some((p) => p.kind === "staff")).toBe(true);
    expect((await queries.listPins(managerA)).every((p) => p.kind === "host")).toBe(true);
    expect(await queries.listDevices(managerA)).toEqual([]);
    const pins = new Set((await queries.listPins(managerA)).map((p) => p.pin));
    expect((await queries.listScans(managerA, ...RANGE)).every((s) => pins.has(s.pin))).toBe(true);
  });

  it("kiriman mesin masuk ke agensinya saja, dan yang sama dilewati", async () => {
    const [device] = await queries.listDevices(ownerA);
    const scan = { pin: "55", at: "2026-12-01 08:00" };
    expect(await queries.receiveScans(device?.webhookKey ?? "", device?.cloudId ?? "", [scan])).toBe(1);
    expect(await queries.receiveScans(device?.webhookKey ?? "", device?.cloudId ?? "", [scan])).toBe(0);
    expect(await queries.receiveScans("salah", device?.cloudId ?? "", [scan])).toBeNull();
    expect((await queries.listScans(ownerB, ...RANGE)).some((s) => s.pin === "55")).toBe(false);
  });

  it("jadwal karyawan tertutup untuk manager, dan kotaknya bisa dikosongkan", async () => {
    const cell = { kind: "host", personId: "demo-a-h1", date: "2030-01-07" } as const;
    expect((await queries.listSchedules(managerA, ...RANGE)).every((s) => s.kind === "host")).toBe(true);
    expect((await queries.saveSchedules(managerA, [{ ...cell, kind: "staff", personId: "demo-a-kr1", value: { startMin: 540, endMin: 1020 } }])).ok).toBe(false);
    expect((await queries.saveSchedules(ownerB, [{ ...cell, value: { startMin: 540, endMin: 1020 } }])).ok).toBe(false);
    await queries.saveSchedules(managerA, [{ ...cell, value: "off" }]);
    expect(await queries.listSchedules(ownerA, cell.date, cell.date)).toEqual([{ ...cell, plan: null, mark: null }]);
    const shift = { startMin: 540, endMin: 1020 };
    await queries.saveSchedules(managerA, [{ ...cell, value: shift }]);
    await queries.saveSchedules(managerA, [{ ...cell, value: "CUTI" }]);
    expect(await queries.listSchedules(ownerA, cell.date, cell.date)).toEqual([{ ...cell, plan: shift, mark: "CUTI" }]);
    await queries.saveSchedules(managerA, [{ ...cell, value: "unmark" }]);
    expect(await queries.listSchedules(ownerA, cell.date, cell.date)).toEqual([{ ...cell, plan: shift, mark: null }]);
    await queries.saveSchedules(managerA, [{ ...cell, value: "clear" }]);
    expect(await queries.listSchedules(ownerA, cell.date, cell.date)).toEqual([]);
  });

  it("warna hari terpisah per agensi dan bisa dikembalikan", async () => {
    const week = ["2030-01-07", "2030-01-08"];
    await queries.saveDayColors(managerA, week, "BIRU");
    await queries.saveDayColors(ownerA, ["2030-01-08"], null);
    expect(await queries.listDayColors(ownerA, "2030-01-07", "2030-01-13")).toEqual([{ date: "2030-01-07", color: "BIRU" }]);
    expect(await queries.listDayColors(ownerB, "2030-01-07", "2030-01-13")).toEqual([]);
  });
});

describe("laporan host di mode contoh", () => {
  const host = (n: number) => ({ hostId: `demo-b-h${n}`, hostName: "X", agencyId: "demo-b", agencyName: "B" });

  it("host hanya melihat miliknya, dan yang disetujui mengisi Input Live", async () => {
    const [mine] = await queries.listOwnReports(host(2), "2000-01-01");
    if (!mine) throw new Error("Laporan contoh tidak ada.");
    expect((await queries.listOwnReports(host(1), "2000-01-01")).every((r) => r.hostId === "demo-b-h1")).toBe(true);
    expect(await queries.getReport(ownerA, mine.id)).toBeNull();
    expect((await queries.submitReport(host(2), mine.id, mine, {})).ok).toBe(false);

    const account = { slot: 1 as const, accountId: mine.accountId, durationMin: 60, coins: 500, usd: 2, violation: "" };
    const session = { hostId: mine.hostId, status: "HADIR" as const, scheduleMin: 420, checkInMin: 425, note: "", accounts: [account] };
    const approval = { result: "approved" as const, sessionId: null, session, applied: 0 };
    expect((await queries.reviewReport(ownerB, mine.id, approval)).ok).toBe(true);
    expect((await queries.reviewReport(ownerB, mine.id, approval)).ok).toBe(false);
    expect((await queries.listSessionsByDate(ownerB, mine.date)).find((s) => s.hostId === mine.hostId)?.accounts).toEqual([account]);
  });
});

describe("akun dan role", () => {
  it("menambah dan mengubah akun, tapi tidak untuk diri sendiri", async () => {
    const login = { email: "a@example.com", password: "contoh-panjang" };
    expect((await queries.createLogin(ownerA, { ...login, person: { role: "production", name: "Tono", staffId: null } })).ok).toBe(true);
    const added = (await queries.listLogins(ownerA)).find((l) => l.name === "Tono");
    expect(added).toMatchObject({ role: "production", status: "AKTIF" });
    expect((await queries.saveMember(ownerA, added?.id ?? "", { name: "Tono", role: "manager", status: "NONAKTIF", staffId: null })).ok).toBe(true);
    // Karyawan pertama sudah dipakai akun manager contoh.
    expect((await queries.saveMember(ownerA, added?.id ?? "", { name: "Tono", role: "manager", status: "AKTIF", staffId: "demo-a-kr1" })).ok).toBe(false);
    expect((await queries.saveMember(ownerA, ownerA.userId, { name: "A", role: "manager", status: "AKTIF", staffId: null })).ok).toBe(false);
    // Host ini sudah punya akun di data contoh.
    expect((await queries.createLogin(ownerA, { ...login, person: { role: "host", hostId: "demo-a-h1" } })).ok).toBe(false);
    expect(await queries.listLogins({ ...ownerA, role: "manager" })).toEqual([]);
  });
});

describe("jadwal sendiri", () => {
  it("karyawan dan host hanya mendapat jadwalnya, dan akun yang belum disambungkan mendapat null", async () => {
    const date = "2030-02-01";
    const cell = { date, value: { startMin: 540, endMin: null } };
    await queries.saveSchedules(ownerA, [{ ...cell, kind: "staff", personId: "demo-a-kr1" }, { ...cell, kind: "host", personId: "demo-a-h2", value: "off" }]);
    const manager = { ...ownerA, userId: "demo-manager", role: "manager" as const };
    expect(await queries.listStaffSchedule(manager, date, date)).toEqual([{ date, plan: { startMin: 540, endMin: null }, mark: null }]);
    expect(await queries.listStaffSchedule(ownerA, date, date)).toBe(null);
    const host = (n: number) => ({ hostId: `demo-a-h${n}`, hostName: "X", agencyId: "demo-a", agencyName: "A" });
    expect(await queries.listHostSchedule(host(2), date, date)).toEqual([{ date, plan: null, mark: null }]);
    expect(await queries.listHostSchedule(host(1), date, date)).toEqual([]);
  });
});

describe("riwayat perubahan dan profil", () => {
  it("setiap penyimpanan tercatat dengan isi sebelum dan sesudahnya, dan hanya owner yang membacanya", async () => {
    const all = { tables: [], before: null, limit: 50 };
    expect(await queries.saveCompany(ownerB, { name: "Agensi Baru", address: "Jl. Baru", approver: "" })).toEqual({ ok: true });
    const changes = await queries.listChanges(ownerB, all);
    const renamed = changes.find((c) => c.table === "agencies");
    expect(renamed).toMatchObject({ action: "UPDATE", actorId: "demo-owner", after: { name: "Agensi Baru" } });
    expect(renamed?.before?.name).not.toBe("Agensi Baru");
    expect(changes.some((c) => c.table === "agency_settings")).toBe(true);
    expect(await queries.listChanges(ownerB, { ...all, tables: ["hosts"] })).toEqual([]);
    expect(await queries.listChanges({ ...ownerB, role: "manager" }, all)).toEqual([]);
    expect((await queries.listChanges(ownerA, all)).some((c) => c.table === "agencies")).toBe(false);
  });

  it("selain owner tidak bisa mengganti profil", async () => {
    expect((await queries.saveCompany(managerA, { name: "X", address: "", approver: "" })).ok).toBe(false);
    expect((await queries.saveShifts(managerA, [])).ok).toBe(false);
  });
});
