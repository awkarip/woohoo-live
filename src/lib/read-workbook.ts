/**
 * Membaca nilai mentah dari file .xlsx. Format tampilan sengaja diabaikan:
 * tanggal dan jam tetap angka, supaya tidak ada pembulatan atau pergeseran zona waktu.
 */
import { strFromU8, unzipSync } from "fflate";

export type CellValue = string | number;
export interface Row {
  /** Nomor baris di Excel, mulai dari 1. */
  number: number;
  /** Kuncinya huruf kolom. Sel kosong tidak ada di sini. */
  cells: Partial<Record<string, CellValue>>;
}
export type Workbook = Map<string, Row[]>;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

const decode = (text: string): string =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (whole, hex: string, decimal: string, name: string) => {
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return decimal ? String.fromCodePoint(Number(decimal)) : (ENTITIES[name] ?? whole);
  });

const attribute = (tag: string, name: string): string | undefined => {
  const value = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag)?.[1];
  return value === undefined ? undefined : decode(value);
};

/** Satu teks bisa terpecah menjadi beberapa <t> kalau sebagian hurufnya ditebalkan. */
const textOf = (xml: string): string =>
  [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((match) => decode(match[1] ?? "")).join("");

function readCell(attributes: string, content: string, shared: string[]): CellValue | undefined {
  const type = attribute(attributes, "t");
  if (type === "inlineStr") return textOf(content) || undefined;
  const raw = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(content)?.[1];
  if (raw === undefined) return undefined;
  if (type === "s") return shared[Number(raw)] || undefined;
  // Teks hasil rumus dan error seperti #REF!. Error akan ditolak saat dibaca sebagai angka.
  if (type === "str" || type === "e") return decode(raw) || undefined;
  return Number(raw);
}

export function readWorkbook(file: Uint8Array): Workbook {
  const files = unzipSync(file);
  const read = (path: string): string => {
    const content = files[path];
    if (!content) throw new Error(`File Excel tidak lengkap: ${path} tidak ada.`);
    return strFromU8(content);
  };
  const shared = files["xl/sharedStrings.xml"]
    ? [...read("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((match) => textOf(match[1] ?? ""))
    : [];
  const targets = new Map(
    [...read("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s([^>]*?)\/?>/g)].map((match) => {
      const tag = match[1] ?? "";
      return [attribute(tag, "Id"), attribute(tag, "Target")?.replace(/^\/?(xl\/)?/, "xl/")] as const;
    }),
  );

  const workbook: Workbook = new Map();
  for (const [, tag = ""] of read("xl/workbook.xml").matchAll(/<sheet\s([^>]*?)\/?>/g)) {
    const name = attribute(tag, "name") ?? "";
    const rows = new Map<number, Row>();
    const cells = read(targets.get(attribute(tag, "r:id")) ?? "").matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g);
    for (const [, attributes = "", content = ""] of cells) {
      const address = /^([A-Z]+)(\d+)$/.exec(attribute(attributes, "r") ?? "");
      const value = readCell(attributes, content, shared);
      if (!address?.[1] || value === undefined) continue;
      const number = Number(address[2]);
      const row = rows.get(number) ?? { number, cells: {} };
      row.cells[address[1]] = value;
      rows.set(number, row);
    }
    workbook.set(name, [...rows.values()].sort((a, b) => a.number - b.number));
  }
  return workbook;
}
