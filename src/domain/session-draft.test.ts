import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, firstDraftError, parseDraft, sessionToDraft, type SessionDraft } from "./session-draft";
import { account, session } from "./test-helpers";

const present: SessionDraft = {
  ...EMPTY_DRAFT,
  status: "HADIR",
  schedule: "6:00",
  checkIn: "6:10",
  account1: "a1",
  duration1: "8:05",
  coins1: "3.420",
  usd1: "13,67",
  violation1: "39%+39,50%",
};
const second = { account2: "a2", duration2: "1:00", coins2: "500" };
const errorsOf = (draft: SessionDraft) => {
  const result = parseDraft("h1", draft);
  return result.ok ? {} : result.errors;
};

describe("membaca isian", () => {
  it("sesi hadir dengan satu akun", () => {
    expect(parseDraft("h1", present)).toEqual({
      ok: true,
      value: {
        hostId: "h1",
        status: "HADIR",
        scheduleMin: 360,
        checkInMin: 370,
        note: "",
        accounts: [{ slot: 1, accountId: "a1", durationMin: 485, coins: 3420, usd: 13.67, violation: "39%+39,50%" }],
      },
    });
  });

  it("akun 2 ikut dibaca, dan USD boleh kosong", () => {
    const result = parseDraft("h1", { ...present, ...second });
    expect(result.ok && result.value.accounts[1]).toEqual(
      { slot: 2, accountId: "a2", durationMin: 60, coins: 500, usd: 0, violation: "" },
    );
  });

  it("tidak hadir membuang hasil live, tapi akun dan jadwal tetap dicatat", () => {
    const result = parseDraft("h1", { ...present, ...second, status: "SAKIT" });
    expect(result.ok && result.value).toMatchObject({
      status: "SAKIT",
      scheduleMin: 360,
      checkInMin: null,
      accounts: [{ slot: 1, accountId: "a1", durationMin: null, coins: 0, usd: 0, violation: "" }],
    });
  });

  it("koin nol diterima kalau memang diketik", () => {
    expect(parseDraft("h1", { ...present, coins1: "0" }).ok).toBe(true);
  });
});

describe("menolak isian", () => {
  it.each<[string, Partial<SessionDraft>, object]>([
    ["tanpa status", { status: "" }, { status: "pilih status" }],
    ["status ngawur", { status: "BOLOS" }, { status: "pilih status" }],
    ["tanpa akun", { account1: "" }, { account1: "pilih akun" }],
    ["tanpa jam masuk", { checkIn: "" }, { checkIn: "isi jam masuk" }],
    ["jam salah", { checkIn: "6.7", schedule: "25:00" }, { checkIn: expect.any(String), schedule: expect.any(String) }],
    ["durasi nol", { duration1: "0:00" }, { duration1: "durasi tidak boleh 0" }],
    ["koin kosong", { coins1: "" }, { coins1: "isi koin" }],
    ["koin pecahan", { coins1: "3,5" }, { coins1: expect.any(String) }],
    ["koin kebesaran", { coins1: "999999999" }, { coins1: expect.stringContaining("tidak valid") }],
    ["USD meragukan", { usd1: "1.500" }, { usd1: expect.any(String) }],
    ["USD tiga desimal", { usd1: "13,675" }, { usd1: expect.stringContaining("2 angka") }],
    ["akun 2 tanpa akun", { coins2: "5" }, { account2: "pilih akun 2", duration2: "isi durasi akun 2" }],
    ["akun 2 sama", { ...second, account2: "a1" }, { account2: "akun 2 tidak boleh sama dengan akun 1" }],
  ])("%s", (_, changes, expected) => expect(errorsOf({ ...present, ...changes })).toEqual(expected));

  it("menyebut kolom paling kiri lebih dulu", () => {
    expect(firstDraftError(errorsOf({ ...present, checkIn: "", coins1: "" }))).toBe("isi jam masuk");
  });
});

describe("mengisi form ubah", () => {
  it("bolak-balik menghasilkan data yang sama", () => {
    const original = session({
      note: "tukar jadwal",
      accounts: [account({ coins: 12345, usd: 49.4, violation: "39%" }), account({ slot: 2, accountId: "a2", durationMin: 60, coins: 0, usd: 0 })],
    });
    const result = parseDraft("h1", sessionToDraft(original));
    expect(result.ok && result.value).toMatchObject({
      status: original.status,
      scheduleMin: 360,
      checkInMin: 370,
      note: "tukar jadwal",
      accounts: original.accounts,
    });
  });

  it("data lama yang kosong tidak dianggap nol", () => {
    const draft = sessionToDraft(session({ status: null, checkInMin: null, accounts: [account({ accountId: null, durationMin: null, coins: 0, usd: 0 })] }));
    expect(draft).toEqual({ ...EMPTY_DRAFT, schedule: "6:00" });
  });
});
