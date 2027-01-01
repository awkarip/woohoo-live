import { Card } from "@/components/Card";
import { SelectField, TextField } from "@/components/Field";
import { FormDialog } from "@/components/FormDialog";
import { Tag } from "@/components/Tag";
import { saveWallet } from "@/data/finance-actions";
import { WALLET_TYPES, type Wallet } from "@/domain/types";
import { WALLET_TYPE_LABELS } from "@/lib/format";

function WalletDialog({ wallet }: { wallet?: Wallet }) {
  return (
    <FormDialog
      trigger={wallet ? "Ubah" : "Tambah rekening"}
      triggerLabel={wallet && `Ubah ${wallet.name}`}
      secondary={!wallet}
      title={wallet ? `Ubah ${wallet.name}` : "Tambah rekening"}
      action={saveWallet}
    >
      <input type="hidden" name="id" value={wallet?.id ?? ""} />
      <TextField label="Nama" name="name" defaultValue={wallet?.name} placeholder="Bank operasional" maxLength={60} required />
      <SelectField
        label="Jenis"
        name="type"
        defaultValue={wallet?.type ?? "bank"}
        options={WALLET_TYPES.map((type) => ({ value: type, label: WALLET_TYPE_LABELS[type] }))}
      />
      {wallet && !wallet.isDefault ? (
        <SelectField
          label="Status"
          name="status"
          defaultValue={wallet.status}
          options={[
            { value: "AKTIF", label: "Aktif" },
            { value: "NONAKTIF", label: "Nonaktif" },
          ]}
        />
      ) : (
        <input type="hidden" name="status" value="AKTIF" />
      )}
      {!wallet && (
        <p className="text-[13px] text-muted">
          Saldonya mulai dari 0. Kalau rekening ini sudah berisi uang, pindahkan dari rekening utama lewat transfer di halaman Keuangan.
        </p>
      )}
    </FormDialog>
  );
}

export function WalletsCard({ wallets }: { wallets: Wallet[] }) {
  return (
    <Card title="Rekening" subtitle="Tempat menyimpan uang. Manager melihat namanya, bukan saldonya." action={<WalletDialog />}>
      <ul className="divide-y divide-line">
        {wallets.map((wallet) => (
          <li key={wallet.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1">
              <b>{wallet.name}</b>
              <span className="ml-2 text-xs text-muted">
                {WALLET_TYPE_LABELS[wallet.type]}
                {wallet.isDefault && " · Rekening utama"}
              </span>
            </span>
            <Tag value={wallet.status} />
            <WalletDialog wallet={wallet} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
