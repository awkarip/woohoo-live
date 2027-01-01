-- Data impor ada yang jenisnya beda dari kategorinya, misalnya uang masuk dengan kategori biaya.
-- Pengguna boleh membetulkannya, tapi hanya supaya sama dengan kategorinya.

create or replace function private.prepare_cash() returns trigger
language plpgsql set search_path = '' as $$
declare
  category_type text;
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' or new.category_id <> old.category_id or new.type <> old.type then
    select c.type into category_type from public.cash_categories c
    where c.id = new.category_id and c.agency_id = new.agency_id;
    if category_type is null then raise exception 'Pilih kategori dari daftar.'; end if;
    new.type := category_type;
  end if;
  if btrim(new.description) = '' then raise exception 'Keterangan wajib diisi.'; end if;
  if new.amount = 0 then raise exception 'Nominal harus lebih dari 0.'; end if;
  return new;
end $$;

grant update (type) on public.cash_transactions to authenticated;
