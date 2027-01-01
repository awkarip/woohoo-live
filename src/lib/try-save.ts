import { unstable_rethrow } from "next/navigation";

/** Koneksi putus tidak boleh menghapus isian, jadi kesalahannya diubah menjadi pesan. */
export async function trySave<T>(run: () => Promise<T>): Promise<T | { ok: false; error: string }> {
  try {
    return await run();
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { ok: false, error: "Belum tersimpan. Periksa koneksi internet, lalu coba lagi." };
  }
}
