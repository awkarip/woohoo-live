import { describe, expect, it } from "vitest";
import { parseDraft } from "./session-draft";
import { prefillSession } from "./session-prefill";

const at = (startMin: number) => ({ startMin, endMin: null });
const base = { planned: undefined, isPresent: false, checkInMin: null, lastScheduleMin: 360, accountId: "a1" };

describe("isian awal Input Live", () => {
  it("jadwal mingguan menang dari sesi terakhir", () => {
    const result = prefillSession({ ...base, planned: { plan: at(540), mark: null }, isPresent: true, checkInMin: 545 });
    expect(result).toMatchObject({ scheduleMin: 540, isAbsent: false, draft: { status: "", schedule: "9:00", checkIn: "9:05", account1: "a1" } });
  });

  it("belum dijadwalkan memakai sesi terakhir", () => {
    expect(prefillSession(base)).toMatchObject({ scheduleMin: 360, isAbsent: false, draft: { status: "", schedule: "6:00" } });
  });

  it("libur tidak punya jadwal, dan yang tetap masuk tidak telat", () => {
    const planned = { plan: null, mark: null };
    expect(prefillSession({ ...base, planned })).toMatchObject({ isAbsent: true, draft: { status: "LIBUR", schedule: "" } });
    expect(prefillSession({ ...base, planned, isPresent: true, checkInMin: 700 })).toMatchObject({ isAbsent: false, draft: { status: "", schedule: "", checkIn: "11:40" } });
  });

  it.each([
    ["IZIN", "IZIN", ""],
    ["SAKIT", "SAKIT", ""],
    ["TANPA KETERANGAN", "TANPA KETERANGAN", ""],
    ["CUTI", "LIBUR", "Cuti"],
    ["PUBLIC HOLIDAY", "LIBUR", "Public holiday"],
  ] as const)("%s menjadi %s dan bisa langsung disimpan", (mark, status, note) => {
    const { draft, isAbsent } = prefillSession({ ...base, planned: { plan: at(540), mark } });
    expect({ isAbsent, status: draft.status, note: draft.note }).toEqual({ isAbsent: true, status, note });
    expect(parseDraft("h1", draft).ok).toBe(true);
  });

  it("scan menang dari status", () => {
    expect(prefillSession({ ...base, planned: { plan: at(540), mark: "SAKIT" }, isPresent: true })).toMatchObject({ isAbsent: false, draft: { status: "", schedule: "9:00" } });
  });
});
