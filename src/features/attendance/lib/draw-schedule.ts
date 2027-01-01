/** Menggambar jadwal satu minggu di canvas, lalu menjadikannya JPG. Hanya jalan di browser. */
import type { CellTone } from "./cell-tone";
import { DEFAULT_DAY_TONE, type DayTone } from "./day-tone";

export interface ScheduleImage {
  title: string;
  subtitle: string;
  days: { label: string; day: string; tone: DayTone }[];
  /** Sudah urut per divisi. */
  rows: { name: string; division: string; cells: { text: string; tone: CellTone | null }[] }[];
}

const SCALE = 2;
const PADDING = 28;
const DIVISION_WIDTH = 150;
const NAME_WIDTH = 180;
const CELL_WIDTH = 116;
const ROW_HEIGHT = 25;
const TITLE_HEIGHT = 80;
/** Blok kosong di antara divisi. */
const GAP_HEIGHT = 16;
const HEAD_HEIGHT = 48;

const COLOR = { ink: "#16161d", muted: "#666873", line: "#c4c4cc", head: DEFAULT_DAY_TONE.fill };

/** Nama panjang dipotong supaya tidak menabrak kolom Senin. */
function fit(context: CanvasRenderingContext2D, text: string, width: number): string {
  if (context.measureText(text).width <= width) return text;
  let end = text.length;
  while (end > 1 && context.measureText(`${text.slice(0, end)}…`).width > width) end -= 1;
  return `${text.slice(0, end)}…`;
}

export async function drawSchedule({ title, subtitle, days, rows }: ScheduleImage): Promise<Blob> {
  const daysLeft = PADDING + DIVISION_WIDTH + NAME_WIDTH;
  const width = daysLeft + CELL_WIDTH * days.length + PADDING;
  const isNewDivision = (index: number) => index > 0 && rows[index]?.division !== rows[index - 1]?.division;
  const gaps = rows.filter((_, i) => isNewDivision(i)).length;
  const height = PADDING * 2 + TITLE_HEIGHT + HEAD_HEIGHT + ROW_HEIGHT * rows.length + GAP_HEIGHT * gaps;
  const canvas = document.createElement("canvas");
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Browser ini tidak bisa membuat gambar.");
  await document.fonts.ready;
  const family = getComputedStyle(document.body).fontFamily;
  const write = (text: string, x: number, y: number, size: number, weight: number, color: string, align: CanvasTextAlign = "left") => {
    context.font = `${weight} ${size}px ${family}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(text, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  };
  /** Kotak bergaris dengan tulisan di tengah. */
  const cell = (x: number, y: number, w: number, h: number, fill: string) => {
    box(x, y, w, h, fill);
    context.strokeStyle = COLOR.line;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, w, h);
  };

  context.scale(SCALE, SCALE);
  context.textBaseline = "middle";
  // JPG tidak punya transparansi, jadi latarnya harus dicat.
  box(0, 0, width, height, "#ffffff");
  write(title, PADDING, PADDING + 16, 28, 700, COLOR.ink);
  write(subtitle, PADDING, PADDING + 50, 17, 500, COLOR.muted);

  const headTop = PADDING + TITLE_HEIGHT;
  const headMiddle = headTop + HEAD_HEIGHT / 2;
  const nameLeft = PADDING + DIVISION_WIDTH;
  const half = HEAD_HEIGHT / 2;
  cell(PADDING, headTop, DIVISION_WIDTH, HEAD_HEIGHT, COLOR.head);
  write("Posisi", PADDING + DIVISION_WIDTH / 2, headMiddle, 15, 700, "#ffffff", "center");
  cell(nameLeft, headTop, NAME_WIDTH, HEAD_HEIGHT, COLOR.head);
  write("Nama", nameLeft + NAME_WIDTH / 2, headMiddle, 15, 700, "#ffffff", "center");
  days.forEach(({ label, day, tone }, i) => {
    const left = daysLeft + CELL_WIDTH * i;
    [label, day].forEach((text, line) => {
      cell(left, headTop + half * line, CELL_WIDTH, half, tone.fill);
      write(text, left + CELL_WIDTH / 2, headTop + half * (line + 0.5) + 1, 14, line === 0 ? 700 : 600, tone.ink, "center");
    });
  });

  let top = headTop + HEAD_HEIGHT;
  rows.forEach(({ name, division, cells }, index) => {
    if (isNewDivision(index)) {
      box(PADDING, top, width - PADDING * 2 + 1, GAP_HEIGHT, COLOR.ink);
      top += GAP_HEIGHT;
    }
    const middle = top + ROW_HEIGHT / 2 + 1;
    cell(nameLeft, top, NAME_WIDTH, ROW_HEIGHT, "#ffffff");
    context.font = `700 14px ${family}`;
    write(fit(context, name, NAME_WIDTH - 20), nameLeft + 10, middle, 14, 700, COLOR.ink);
    cell(PADDING, top, DIVISION_WIDTH, ROW_HEIGHT, "#ffffff");
    write(division, PADDING + DIVISION_WIDTH / 2, middle, 14, 500, COLOR.ink, "center");
    cells.forEach(({ text, tone }, i) => {
      const left = daysLeft + CELL_WIDTH * i;
      cell(left, top, CELL_WIDTH, ROW_HEIGHT, tone?.fill ?? "#ffffff");
      write(text, left + CELL_WIDTH / 2, middle, tone ? 12 : 14, tone ? 700 : 600, tone?.ink ?? COLOR.ink, "center");
    });
    top += ROW_HEIGHT;
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Gambar gagal dibuat."))), "image/jpeg", 0.92);
  });
}

/** Di HP membuka menu bagikan, misalnya ke WhatsApp. Di komputer langsung diunduh. */
export async function shareOrDownload(blob: Blob, filename: string): Promise<"shared" | "downloaded"> {
  const file = new File([blob], filename, { type: blob.type });
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (error) {
      // Pengguna menutup menunya sendiri. Penyebab lain dilanjutkan ke unduhan biasa.
      if (error instanceof DOMException && error.name === "AbortError") return "shared";
      console.warn("Menu bagikan tidak bisa dibuka:", error);
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}
