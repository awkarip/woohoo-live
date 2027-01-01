import { expect, it } from "vitest";
import { parseCell, weekOf } from "./schedule";

it("minggu selalu Senin sampai Minggu, juga di pergantian tahun", () => {
  expect(weekOf("2027-01-01")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  expect(weekOf("2026-12-28")[0]).toBe("2026-12-28");
  expect(weekOf("2027-01-03")[0]).toBe("2026-12-28");
});

it("membaca jam, libur, dan kosong", () => {
  expect(parseCell("9")).toEqual({ ok: true, value: { startMin: 540, endMin: null } });
  expect(parseCell("23:45")).toEqual({ ok: true, value: { startMin: 1425, endMin: null } });
  expect(parseCell("0:00")).toEqual({ ok: true, value: { startMin: 0, endMin: null } });
  expect(parseCell(" Libur ")).toEqual({ ok: true, value: "off" });
  expect(parseCell("l")).toEqual({ ok: true, value: "off" });
  expect(parseCell(" ")).toEqual({ ok: true, value: "clear" });
  expect(parseCell("9")).toEqual({ ok: true, value: { startMin: 540, endMin: null } });
  expect(parseCell("9-17")).toEqual({ ok: false });
  expect(parseCell("25:00")).toEqual({ ok: false });
  expect(parseCell("pagi")).toEqual({ ok: false });
});

it("membaca kode status, huruf kecil atau kata lengkapnya", () => {
  const values = ["c", "PH", "i", "S", "tk", "cuti"].map((text) => parseCell(text));
  expect(values.map((v) => v.ok && v.value)).toEqual(["CUTI", "PUBLIC HOLIDAY", "IZIN", "SAKIT", "TANPA KETERANGAN", "CUTI"]);
});
