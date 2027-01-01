import { describe, expect, it } from "vitest";
import { parseCompany, parseShifts } from "./company";

describe("parseCompany", () => {
  it("merapikan spasi, dan alamat boleh kosong", () => {
    expect(parseCompany({ name: "  Agensi   Contoh ", address: "", approver: " Budi " })).toEqual({ ok: true, value: { name: "Agensi Contoh", address: "", approver: "Budi" } });
  });
  it("nama wajib diisi dan tidak boleh kepanjangan", () => {
    expect(parseCompany({ name: " ", address: "", approver: "" }).ok).toBe(false);
    expect(parseCompany({ name: "a".repeat(81), address: "", approver: "" }).ok).toBe(false);
  });
});

describe("parseShifts", () => {
  it("melewati baris kosong dan mengurutkan dari yang paling pagi", () => {
    expect(parseShifts([{ name: "Malam", start: "19:20" }, { name: "", start: " " }, { name: "Pagi", start: "7" }])).toEqual({
      ok: true,
      value: [{ name: "Pagi", startMin: 420 }, { name: "Malam", startMin: 1160 }],
    });
    expect(parseShifts([])).toEqual({ ok: true, value: [] });
  });
  it.each([
    [[{ name: "", start: "9" }]],
    [[{ name: "Pagi", start: "" }]],
    [[{ name: "Pagi", start: "25" }]],
    [[{ name: "Pagi", start: "7" }, { name: "pagi", start: "8" }]],
  ])("menolak %j", (rows) => expect(parseShifts(rows).ok).toBe(false));
});
