import { fitWithin, MAX_RECEIPT_BYTES } from "@/domain/receipt";

const MAX_SIDE = 1600;

/**
 * Mengubah foto HP yang besar jadi JPEG kecil. Digambar ulang, jadi lokasi GPS di fotonya ikut hilang.
 * null kalau browser tidak bisa membaca fotonya.
 */
export async function shrinkPhoto(file: File): Promise<File | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  const canvas = document.createElement("canvas");
  Object.assign(canvas, fitWithin(bitmap.width, bitmap.height, MAX_SIDE));
  const context = canvas.getContext("2d");
  if (!context) return null;
  // PNG transparan akan jadi hitam tanpa ini.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.8, 0.6, 0.4]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_RECEIPT_BYTES) return new File([blob], "nota.jpg", { type: "image/jpeg" });
  }
  return null;
}
