/** Membaca tabel dari file .xlsx atau .csv di browser. */
import { findHeader, guessColumns, type Cell } from "@/domain/backstage";
import { readWorkbook, type Row } from "./read-workbook";

const MAX_BYTES = 5_000_000;

/** AA menjadi 26. */
const columnIndex = (letters: string): number => [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;

function toTable(rows: Row[]): Cell[][] {
  const table: Cell[][] = Array.from({ length: rows.at(-1)?.number ?? 0 }, () => []);
  for (const { number, cells } of rows) {
    const line = table[number - 1];
    if (line) for (const [letters, value] of Object.entries(cells)) line[columnIndex(letters)] = value;
  }
  // Sel kosong di tengah harus benar-benar ada, bukan lubang di array.
  return table.map((line) => Array.from(line));
}

export function parseCsv(text: string): Cell[][] {
  const content = text.replace(/^\uFEFF/, "");
  const firstLine = content.split("\n", 1)[0] ?? "";
  const count = (mark: string) => firstLine.split(mark).length;
  const separator = [",", ";", "\t"].toSorted((a, b) => count(b) - count(a))[0] ?? ",";
  const table: string[][] = [[]];
  let cell = "";
  let isQuoted = false;
  const endCell = () => {
    table.at(-1)?.push(cell);
    cell = "";
  };
  for (let i = 0; i < content.length; i++) {
    const char = content[i] ?? "";
    if (isQuoted && char === '"' && content[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (char === '"') isQuoted = !isQuoted;
    else if (!isQuoted && char === separator) endCell();
    else if (!isQuoted && char === "\n") {
      endCell();
      table.push([]);
    } else if (char !== "\r" || isQuoted) cell += char;
  }
  endCell();
  return table;
}

/** Memilih sheet yang punya kolom akun dan berlian. Kalau tidak ada, sheet pertama yang berisi. */
export async function readTable(file: File): Promise<Cell[][]> {
  if (file.size > MAX_BYTES) throw new Error("Filenya lebih dari 5 MB.");
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text());
  const sheets = [...readWorkbook(new Uint8Array(await file.arrayBuffer())).values()].filter((rows) => rows.length > 0).map(toTable);
  const hasColumns = (table: Cell[][]) => guessColumns(table[findHeader(table)] ?? []).diamonds !== null;
  return sheets.find(hasColumns) ?? sheets[0] ?? [];
}
