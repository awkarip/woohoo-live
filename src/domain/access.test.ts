import { describe, expect, it } from "vitest";
import { can, parseMember, parseNewLogin } from "./access";

const form = { name: " Rina  Contoh ", role: "manager", hostId: "", staffId: "", email: " Rina@Example.com ", password: "contoh-panjang" };

describe("akses", () => {
  it("tiap role hanya membuka bagiannya", () => {
    expect(can("owner", "finance")).toBe(true);
    expect(can("manager", "finance")).toBe(false);
    expect(can("manager", "cash")).toBe(true);
    expect(can("talent_manager", "cash")).toBe(false);
    expect(can("talent_manager", "live")).toBe(true);
    expect(can("production", "live")).toBe(false);
    expect(can("production", "attendance")).toBe(true);
  });
});

describe("akun baru", () => {
  it("merapikan nama dan email", () => {
    expect(parseNewLogin(form)).toEqual({ ok: true, value: { email: "rina@example.com", password: "contoh-panjang", person: { role: "manager", name: "Rina Contoh", staffId: null } } });
  });
  it("host memakai ID host, bukan nama yang diketik", () => {
    expect(parseNewLogin({ ...form, role: "host", hostId: "h1" })).toMatchObject({ ok: true, value: { person: { role: "host", hostId: "h1" } } });
    expect(parseNewLogin({ ...form, role: "host" }).ok).toBe(false);
  });
  it.each([{ email: "bukan-email" }, { password: "pendek" }, { password: "a".repeat(73) }, { role: "admin" }, { name: "  " }])("menolak %j", (change) => {
    expect(parseNewLogin({ ...form, ...change }).ok).toBe(false);
  });
  it("role yang tidak dikenal ditolak saat mengubah", () => {
    expect(parseMember({ name: "A", role: "host", status: "AKTIF", staffId: "" }).ok).toBe(false);
    expect(parseMember({ name: "A", role: "production", status: "NONAKTIF", staffId: "s1" })).toEqual({ ok: true, value: { name: "A", role: "production", status: "NONAKTIF", staffId: "s1" } });
  });
});
