"use client";

import { useState } from "react";
import { FormDialog } from "@/components/FormDialog";
import { saveCashItems } from "@/data/finance-actions";
import { monthOf } from "@/domain/calendar";
import { itemValue } from "@/domain/cash-items";
import { cashValue } from "@/domain/finance";
import { parseDecimal, parseMoney } from "@/domain/parse-input";
import type { CashTransaction } from "@/domain/types";
import { formatDecimalInput, formatNumber, formatRupiah } from "@/lib/format";
import { ROW_ACTION } from "./quick-styles";

const INPUT = "min-h-10 w-full min-w-0 rounded-lg border border-field bg-card px-2 text-base tabular-nums sm:text-sm";
const EMPTY_ROWS = 3;

/** Mencatat isi nota per barang. */
export function ItemsDialog({ transaction }: { transaction: CashTransaction }) {
  const { id, code, date, items } = transaction;
  return (
    <FormDialog trigger={items.length > 0 ? "Isi" : "+ Isi"} triggerLabel={`Isi nota ${code}`} triggerClassName={ROW_ACTION} title={`Isi nota ${code}`} action={saveCashItems}>
      <input type="hidden" name="cashId" value={id} />
      <input type="hidden" name="month" value={monthOf(date)} />
      <ItemFields transaction={transaction} />
    </FormDialog>
  );
}

function ItemFields({ transaction }: { transaction: CashTransaction }) {
  const [rows, setRows] = useState(() => [
    ...transaction.items.map((item, id) => ({ id, name: item.name, qty: formatDecimalInput(item.qty), price: formatNumber(item.price) })),
    ...Array.from({ length: transaction.items.length > 0 ? 1 : EMPTY_ROWS }, (_, i) => ({ id: transaction.items.length + i, name: "", qty: "", price: "" })),
  ]);
  const change = (id: number, changes: Partial<(typeof rows)[number]>) => setRows((before) => before.map((row) => (row.id === id ? { ...row, ...changes } : row)));
  const filled = rows.reduce((sum, row) => {
    const qty = parseDecimal(row.qty);
    const price = parseMoney(row.price);
    return sum + (qty.ok && price.ok ? itemValue({ qty: qty.value ?? 1, price: price.value ?? 0 }) : 0);
  }, 0);
  const rest = cashValue(transaction) - filled;
  return (
    <>
      <p className="text-muted">{transaction.description}, {formatRupiah(cashValue(transaction))}</p>
      <div aria-hidden className="grid grid-cols-[1fr_60px_110px] gap-2 text-xs text-muted">
        <span>Barang</span>
        <span>Jumlah</span>
        <span>Harga satuan</span>
      </div>
      <div className="max-h-72 space-y-2 overflow-y-auto">
        {rows.map((row, i) => (
          <div key={row.id} className="grid grid-cols-[1fr_60px_110px] gap-2">
            <input name="itemName" aria-label={`Barang ${i + 1}`} value={row.name} onChange={(e) => change(row.id, { name: e.target.value })} maxLength={100} autoComplete="off" className={INPUT} />
            <input name="itemQty" aria-label={`Jumlah ${i + 1}`} value={row.qty} onChange={(e) => change(row.id, { qty: e.target.value })} placeholder="1" inputMode="decimal" autoComplete="off" className={INPUT} />
            <input name="itemPrice" aria-label={`Harga ${i + 1}`} value={row.price} onChange={(e) => change(row.id, { price: e.target.value })} placeholder="25.000" autoComplete="off" className={INPUT} />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => setRows((before) => [...before, { id: Math.max(...before.map((r) => r.id)) + 1, name: "", qty: "", price: "" }])} className="min-h-9 cursor-pointer font-semibold text-accent">
          + Barang
        </button>
        <span className={`tabular-nums ${rest < 0 ? "text-danger" : "text-muted"}`}>{rest === 0 ? "Pas dengan nominalnya" : rest > 0 ? `Belum dirinci ${formatRupiah(rest)}` : `Kelebihan ${formatRupiah(-rest)}`}</span>
      </div>
      <p className="text-[13px] text-muted">Kosongkan nama dan harganya untuk menghapus barang.</p>
    </>
  );
}
