import { Card } from "@/components/Card";
import { SelectField, TextField } from "@/components/Field";
import { Fold } from "@/components/Fold";
import { FormDialog } from "@/components/FormDialog";
import { saveCategory } from "@/data/finance-actions";
import type { CashCategory } from "@/domain/types";
import { calmName } from "@/lib/format";

const TYPE_LABELS = { income: "Uang masuk", expense: "Uang keluar" } as const;
const yesNo = (value: boolean) => (value ? "yes" : "no");

function CategoryDialog({ category }: { category?: CashCategory }) {
  return (
    <FormDialog
      trigger={category ? "Ubah" : "Tambah kategori"}
      triggerLabel={category && `Ubah ${category.name}`}
      secondary={!category}
      title={category ? `Ubah ${category.name}` : "Tambah kategori"}
      action={saveCategory}
    >
      <input type="hidden" name="id" value={category?.id ?? ""} />
      <TextField label="Nama" name="name" defaultValue={category?.name} placeholder="Biaya sewa kantor" maxLength={60} required />
      {category ? (
        <input type="hidden" name="type" value={category.type} />
      ) : (
        <SelectField
          label="Tipe"
          name="type"
          defaultValue="expense"
          options={[
            { value: "expense", label: TYPE_LABELS.expense },
            { value: "income", label: TYPE_LABELS.income },
          ]}
        />
      )}
      <TextField
        label="Kelompok di laba rugi"
        name="groupName"
        defaultValue={category?.groupName}
        placeholder="Operasional"
        maxLength={60}
      />
      <SelectField
        label="Masuk laba rugi?"
        name="inProfitLoss"
        defaultValue={yesNo(category?.inProfitLoss ?? true)}
        options={[
          { value: "yes", label: "Ya, hasil atau biaya usaha" },
          { value: "no", label: "Tidak, seperti modal, pinjaman, atau pengambilan owner" },
        ]}
      />
      <SelectField
        label="Siapa yang boleh melihat?"
        name="isSensitive"
        defaultValue={category ? yesNo(category.isSensitive) : ""}
        placeholder="Pilih"
        options={[
          { value: "no", label: "Owner dan manager" },
          { value: "yes", label: "Hanya owner, seperti gaji" },
        ]}
      />
      {category && <p className="text-[13px] text-muted">Perubahan ini berlaku juga untuk transaksi dan laporan bulan lama.</p>}
    </FormDialog>
  );
}

export function CategoriesCard({ categories }: { categories: CashCategory[] }) {
  const groupName = (c: CashCategory) => (c.type === "income" ? TYPE_LABELS.income : calmName(c.groupName) || "Tanpa kelompok");
  const groups = Map.groupBy(categories, groupName);
  const details = (c: CashCategory) =>
    [!c.inProfitLoss && "Di luar laba rugi", c.isSensitive && "Hanya owner"]
      .filter(Boolean)
      .join(" · ");
  return (
    <Card title="Kategori kas" subtitle="Kelompok dipakai untuk menyusun laporan laba rugi." action={<CategoryDialog />}>
      {categories.length === 0 && <p className="py-4 text-center text-muted">Belum ada kategori, jadi kas belum bisa dicatat.</p>}
      <div className="divide-y divide-line">
        {[...groups].map(([name, items]) => (
          <Fold key={name} title={name} note={`${items.length} kategori`}>
            <ul className="divide-y divide-line pl-5">
              {items.map((category) => (
                <li key={category.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    {category.name}
                    <span className="ml-2 text-xs text-muted">{details(category)}</span>
                  </span>
                  <CategoryDialog category={category} />
                </li>
              ))}
            </ul>
          </Fold>
        ))}
      </div>
    </Card>
  );
}
