import { expect, it } from "vitest";
import { hrefWith, readDate, readMonth, readOption, readPage } from "./search-params";

it("mengganti isi URL yang salah dengan nilai bawaan", () => {
  expect(readMonth({ month: "2026-13" }, "2026-12")).toBe("2026-12");
  expect(readMonth({ month: ["2026-10", "2026-11"] }, "2026-12")).toBe("2026-12");
  expect(readDate({ date: "2026-02-30" }, "2026-12-01")).toBe("2026-12-01");
  expect(readOption({ view: "ngawur" }, "view", ["host", "day"], "host")).toBe("host");
});

it("nomor halaman selalu di dalam batas", () => {
  expect(readPage({ page: "99" }, 3)).toBe(3);
  expect(readPage({ page: "-1" }, 3)).toBe(1);
  expect(readPage({ page: "2" }, 3)).toBe(2);
  expect(readPage({}, 0)).toBe(1);
});

it("menyusun alamat", () => {
  expect(hrefWith("/cash", { month: "2026-12", page: 2 })).toBe("/cash?month=2026-12&page=2");
});
