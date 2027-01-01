"use client";

/** Judul halaman menjadi nama file PDF, jadi diganti selama mencetak. */
export function PrintButton({ fileName }: { fileName: string }) {
  const print = () => {
    const title = document.title;
    window.addEventListener("afterprint", () => (document.title = title), { once: true });
    document.title = fileName;
    window.print();
  };
  return (
    <button type="button" onClick={print} className="cursor-pointer rounded px-1 py-1.5 font-semibold text-accent">
      Cetak atau simpan PDF
    </button>
  );
}
