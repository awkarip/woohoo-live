-- Isi nota per barang: [{"name": "Kertas A4", "qty": 2, "price": 50000}].
-- Disimpan di kasnya, jadi hak akses, audit, dan tutup bukunya ikut aturan kas. Saldo tetap memakai qty * amount.

alter table public.cash_transactions
  add column items jsonb not null default '[]'
    check (case when jsonb_typeof(items) = 'array' then jsonb_array_length(items) <= 50 else false end);

grant insert (items), update (items) on public.cash_transactions to authenticated;
