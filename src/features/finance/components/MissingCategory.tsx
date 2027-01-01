/** Petunjuk saat kategori khusus kasbon atau modal investor belum dibuat. */
export function MissingCategory({ purpose, type }: { purpose: "kasbon" | "modal investor"; type: "uang masuk" | "uang keluar" }) {
  return (
    <p className="text-[13px] text-warn">
      Belum ada kategori untuk {purpose}. Buat dulu di Pengaturan dengan tipe {type}, tidak masuk laba rugi, dan hanya bisa dilihat owner.
    </p>
  );
}
