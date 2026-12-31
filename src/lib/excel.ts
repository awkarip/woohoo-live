/** Membuat file .xlsx dari tabel sederhana. */
import writeXlsxFile, { type Cell, type Sheet } from "write-excel-file/universal-single-thread";
import { isDate } from "@/domain/calendar";

type ColumnKind = "text" | "date" | "whole" | "decimal" | "rupiah" | "duration";

export interface ExcelColumn {
  title: string;
  kind: ColumnKind;
  width: number;
}

/** Tanggal ditulis yyyy-mm-dd dan durasi dalam menit. null menjadi sel kosong. */
export type ExcelValue = string | number | null;

export interface ExcelSheet {
  name: string;
  columns: ExcelColumn[];
  rows: ExcelValue[][];
  /** Baris total di bawah, dicetak tebal. */
  footer?: ExcelValue[][];
}

const FORMATS: Record<Exclude<ColumnKind, "text">, string> = {
  date: "dd/mm/yyyy",
  whole: "#,##0",
  decimal: "#,##0.00",
  rupiah: '"Rp"#,##0;[Red]-"Rp"#,##0',
  duration: "[h]:mm",
};

function toCell(value: ExcelValue, kind: ColumnKind, isBold: boolean): Cell {
  const style = isBold ? ({ fontWeight: "bold" } as const) : {};
  if (value === null) return null;
  // Teks selalu bertipe String, jadi nama seperti "=1+1" tidak pernah dijalankan sebagai rumus.
  const isDateCell = kind === "date" && isDate(String(value));
  if (kind === "text" || (typeof value === "string" && !isDateCell)) return { value: String(value), type: String, ...style };
  if (isDateCell) return { value: new Date(`${value}T00:00:00Z`), type: Date, format: FORMATS.date, ...style };
  const number = kind === "duration" ? Number(value) / 1440 : Number(value);
  return { value: number, type: Number, format: FORMATS[kind], ...style };
}

export async function buildExcel(sheets: ExcelSheet[]): Promise<ArrayBuffer> {
  const content = sheets.map(({ name, columns, rows, footer = [] }): Sheet<ArrayBuffer | Blob> => {
    const line = (isBold: boolean) => (row: ExcelValue[]) =>
      columns.map((column, i) => toCell(row[i] ?? null, column.kind, isBold));
    const header = columns.map((column): Cell => ({
      value: column.title,
      type: String,
      fontWeight: "bold",
      backgroundColor: "#F0F0F3",
      align: column.kind === "text" || column.kind === "date" ? "left" : "right",
    }));
    return {
      sheet: name,
      columns: columns.map(({ width }) => ({ width })),
      stickyRowsCount: 1,
      data: [header, ...rows.map(line(false)), ...footer.map(line(true))],
    };
  });
  return writeXlsxFile(content).toArrayBuffer();
}

export function excelResponse(content: ArrayBuffer, filename: string): Response {
  return new Response(content, {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${filename}"`,
      // Isinya tergantung hak akses pengguna, jadi tidak boleh disimpan cache mana pun.
      "cache-control": "private, no-store",
    },
  });
}
