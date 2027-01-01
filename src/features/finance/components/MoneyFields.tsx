import { SelectField } from "@/components/Field";
import type { CashCategory, CashType, Wallet } from "@/domain/types";

/** Rekening dan kategori untuk uang yang otomatis tercatat di Kas. */
export function MoneyFields({ type, wallets, categories }: { type: CashType; wallets: Wallet[]; categories: CashCategory[] }) {
  return (
    <>
      <SelectField
        label={type === "income" ? "Masuk ke rekening" : "Dibayar dari rekening"}
        name="walletId"
        defaultValue={wallets.find((w) => w.isDefault)?.id ?? ""}
        placeholder="Pilih rekening"
        options={wallets.filter((w) => w.status === "AKTIF").map((w) => ({ value: w.id, label: w.name }))}
      />
      <SelectField
        label="Kategori"
        name="categoryId"
        defaultValue={categories.length === 1 ? (categories[0]?.id ?? "") : ""}
        placeholder="Pilih kategori"
        options={categories.map((c) => ({ value: c.id, label: c.name }))}
      />
    </>
  );
}
