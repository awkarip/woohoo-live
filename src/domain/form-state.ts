/** Jawaban server untuk sebuah form. */
export type FormState =
  | { status: "idle" }
  | { status: "error"; message: string }
  /** Butuh persetujuan pengguna. `confirmed` dikirim balik kalau pengguna setuju. */
  | { status: "confirm"; message: string; confirmed: string }
  | { status: "saved"; message: string };
