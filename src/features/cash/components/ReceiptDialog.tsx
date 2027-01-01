import { FormDialog } from "@/components/FormDialog";
import { saveReceipt } from "@/data/receipt-actions";
import type { CashTransaction } from "@/domain/types";
import { receiptUrl } from "@/lib/routes";
import { PhotoField } from "@/components/PhotoField";
import { ROW_ACTION } from "./quick-styles";

/** Melihat, menambah, atau mengganti foto nota. Setelah tutup buku, fotonya hanya bisa dilihat. */
export function ReceiptDialog({ transaction, isClosed }: { transaction: CashTransaction; isClosed: boolean }) {
  const { id, code, hasReceipt } = transaction;
  const link = hasReceipt && (
    <a href={receiptUrl(id)} target="_blank" className="font-semibold text-accent" aria-label={`Lihat nota ${code}`}>
      Lihat nota
    </a>
  );
  if (isClosed) return link;
  return (
    <FormDialog
      trigger={hasReceipt ? "Nota" : "+ Nota"}
      triggerLabel={`${hasReceipt ? "Nota" : "Tambah nota"} ${code}`}
      triggerClassName={ROW_ACTION}
      title={`Nota ${code}`}
      action={saveReceipt}
    >
      <input type="hidden" name="cashId" value={id} />
      {link && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- lewat pemeriksaan akses, tidak boleh disimpan pengoptimal gambar */}
          <img src={receiptUrl(id)} alt={`Nota ${code}`} className="max-h-80 rounded-lg border border-line" />
          <p>{link}</p>
        </>
      )}
      <PhotoField label={hasReceipt ? "Ganti dengan foto lain" : "Foto nota"} name="photo" />
      <p className="text-[13px] text-muted">Foto nota, struk, atau bukti transfer. Ukurannya dikecilkan otomatis.</p>
    </FormDialog>
  );
}
