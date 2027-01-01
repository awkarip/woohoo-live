/** Angka menjadi kata untuk slip, contoh 2710000 menjadi "Dua juta tujuh ratus sepuluh ribu rupiah". */
const DIGITS = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
const SCALES: [size: number, word: string][] = [
  [1e12, "triliun"],
  [1e9, "miliar"],
  [1e6, "juta"],
  [1e3, "ribu"],
  [100, "ratus"],
];

function words(value: number): string {
  if (value < 12) return DIGITS[value] ?? "";
  if (value < 20) return `${words(value - 10)} belas`;
  if (value < 100) return `${words(Math.floor(value / 10))} puluh ${words(value % 10)}`;
  // Hanya seratus dan seribu yang memakai "se". Satu juta tetap "satu juta".
  if (value < 200) return `seratus ${words(value - 100)}`;
  if (value >= 1000 && value < 2000) return `seribu ${words(value - 1000)}`;
  const scale = SCALES.find(([size]) => value >= size);
  return scale ? `${words(Math.floor(value / scale[0]))} ${scale[1]} ${words(value % scale[0])}` : "";
}

export function terbilang(value: number): string {
  const amount = Math.round(Math.abs(value));
  const text = `${value < 0 && amount > 0 ? "minus " : ""}${words(amount) || "nol"} rupiah`.replace(/\s+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
