-- Keuangan tahap 1: rekening, transfer antar rekening, detail kas, dan kelompok laba rugi.
-- Total saldo tidak berubah oleh migration ini. Saldo awal dan semua kas lama masuk ke rekening utama.

-- Rekening ---------------------------------------------------------------------

-- Nomor rekening bank sengaja tidak disimpan, karena officer ikut membaca tabel ini.
create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  name text not null check (btrim(name) <> ''),
  type text not null check (type in ('cash', 'bank', 'ewallet')),
  status text not null default 'AKTIF' check (status in ('AKTIF', 'NONAKTIF')),
  is_default boolean not null default false,
  unique (agency_id, id),
  -- Rekening utama memegang saldo awal, jadi harus selalu aktif.
  check (not is_default or status = 'AKTIF')
);
create unique index wallets_name_unique on public.wallets (agency_id, lower(name));
create unique index wallets_default_unique on public.wallets (agency_id) where is_default;

insert into public.wallets (agency_id, name, type, is_default)
select id, 'Kas Utama', 'cash', true from public.agencies;

create function private.add_default_wallet() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.wallets (agency_id, name, type, is_default) values (new.id, 'Kas Utama', 'cash', true);
  return null;
end $$;
create trigger add_default_wallet after insert on public.agencies
  for each row execute function private.add_default_wallet();

-- Detail kas -------------------------------------------------------------------

alter table public.cash_transactions
  add column wallet_id uuid,
  add column payee text not null default '',
  add column reference text not null default '';

-- Trigger dimatikan sebentar: bulan yang sudah tutup buku pun harus mendapat rekening.
alter table public.cash_transactions disable trigger user;
update public.cash_transactions t set wallet_id = w.id
from public.wallets w where w.agency_id = t.agency_id and w.is_default;
alter table public.cash_transactions enable trigger user;

alter table public.cash_transactions
  alter column wallet_id set not null,
  add foreign key (agency_id, wallet_id) references public.wallets (agency_id, id);
create index cash_transactions_wallet_idx on public.cash_transactions (agency_id, wallet_id);

create function private.assert_wallet_active(target_agency uuid, target_wallet uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.wallets where agency_id = target_agency and id = target_wallet and status = 'AKTIF'
  ) then
    raise exception 'Pilih rekening yang aktif.';
  end if;
end $$;

-- Impor tidak mengenal rekening, jadi kas tanpa rekening masuk ke rekening utama.
create function private.assign_wallet() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.wallet_id is null then
    select id into new.wallet_id from public.wallets where agency_id = new.agency_id and is_default;
  elsif auth.uid() is not null and (tg_op = 'INSERT' or new.wallet_id <> old.wallet_id) then
    perform private.assert_wallet_active(new.agency_id, new.wallet_id);
  end if;
  return new;
end $$;
create trigger assign_wallet before insert or update on public.cash_transactions
  for each row execute function private.assign_wallet();

-- Transfer ---------------------------------------------------------------------

-- Memindah uang sendiri, jadi bukan pemasukan atau pengeluaran.
create table public.wallet_transfers (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  transfer_date date not null,
  from_wallet_id uuid not null,
  to_wallet_id uuid not null,
  amount bigint not null check (amount between 1 and 1000000000000),
  note text not null default '',
  unique (agency_id, code),
  check (from_wallet_id <> to_wallet_id),
  foreign key (agency_id, from_wallet_id) references public.wallets (agency_id, id),
  foreign key (agency_id, to_wallet_id) references public.wallets (agency_id, id)
);
create index wallet_transfers_date_idx on public.wallet_transfers (agency_id, transfer_date);
create index wallet_transfers_from_idx on public.wallet_transfers (agency_id, from_wallet_id);
create index wallet_transfers_to_idx on public.wallet_transfers (agency_id, to_wallet_id);

create function private.check_transfer() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.from_wallet_id = new.to_wallet_id then
    raise exception 'Rekening asal dan tujuan harus berbeda.';
  end if;
  if tg_op = 'INSERT' or new.from_wallet_id <> old.from_wallet_id then
    perform private.assert_wallet_active(new.agency_id, new.from_wallet_id);
  end if;
  if tg_op = 'INSERT' or new.to_wallet_id <> old.to_wallet_id then
    perform private.assert_wallet_active(new.agency_id, new.to_wallet_id);
  end if;
  return new;
end $$;

create trigger assign_code before insert on public.wallet_transfers
  for each row execute function private.assign_code('T', '4');
create trigger check_transfer before insert or update on public.wallet_transfers
  for each row execute function private.check_transfer();
create trigger guard_closed_month before insert or update or delete on public.wallet_transfers
  for each row execute function private.guard_closed_month('transfer_date');
create trigger keep_identity before update on public.wallet_transfers
  for each row execute function private.keep_identity();

create trigger write_audit after insert or update or delete on public.wallets
  for each row execute function private.write_audit();
create trigger write_audit after insert or update or delete on public.wallet_transfers
  for each row execute function private.write_audit();

-- Laba rugi --------------------------------------------------------------------

-- false untuk uang yang bukan hasil usaha: modal, pengambilan owner, pinjaman.
alter table public.cash_categories add column in_profit_loss boolean not null default true;

-- Saldo tiap rekening di awal bulan. Jumlah semuanya sama dengan opening_balance_for().
-- Security invoker: officer tidak bisa membaca monthly_closings, jadi hasilnya kosong.
create function public.wallet_balances_for(p_agency_id uuid, p_month date)
returns table (wallet_id uuid, balance numeric)
language sql stable security invoker set search_path = '' as $$
  with first_month as (
    select month, opening_balance from public.monthly_closings
    where agency_id = p_agency_id and opening_balance is not null
    order by month limit 1
  ), movements as (
    select t.wallet_id, case when t.type = 'income' then t.qty * t.amount else -t.qty * t.amount end as amount
    from public.cash_transactions t, first_month f
    where t.agency_id = p_agency_id and t.transaction_date >= f.month and t.transaction_date < p_month
    union all
    select side.wallet_id, side.amount
    from public.wallet_transfers r
    cross join first_month f
    cross join lateral (values (r.from_wallet_id, -r.amount), (r.to_wallet_id, r.amount)) as side(wallet_id, amount)
    where r.agency_id = p_agency_id and r.transfer_date >= f.month and r.transfer_date < p_month
  )
  select w.id, case when w.is_default then f.opening_balance else 0 end
    + coalesce((select sum(m.amount) from movements m where m.wallet_id = w.id), 0)
  from public.wallets w, first_month f
  where w.agency_id = p_agency_id and f.month <= p_month
$$;

-- Hak akses --------------------------------------------------------------------

revoke all on public.wallets, public.wallet_transfers from anon, authenticated;
revoke all on function
  private.add_default_wallet(), private.assert_wallet_active(uuid, uuid), private.assign_wallet(),
  private.check_transfer(), public.wallet_balances_for(uuid, date)
from public, anon, authenticated;
grant execute on function private.assert_wallet_active(uuid, uuid) to authenticated;
grant execute on function public.wallet_balances_for(uuid, date) to authenticated, service_role;

grant select, insert, update, delete on public.wallets, public.wallet_transfers to service_role;
grant select on public.wallets, public.wallet_transfers to authenticated;
grant insert (agency_id, name, type, status), update (name, type, status) on public.wallets to authenticated;
grant insert (agency_id, transfer_date, from_wallet_id, to_wallet_id, amount, note),
  update (transfer_date, from_wallet_id, to_wallet_id, amount, note)
  on public.wallet_transfers to authenticated;
grant insert (wallet_id, payee, reference), update (wallet_id, payee, reference)
  on public.cash_transactions to authenticated;
grant insert (in_profit_loss), update (in_profit_loss) on public.cash_categories to authenticated;

alter table public.wallets enable row level security;
alter table public.wallet_transfers enable row level security;

-- Officer perlu nama rekening untuk mencatat kas, tapi tidak bisa menghitung saldonya.
create policy "anggota membaca rekening" on public.wallets for select to authenticated
  using (agency_id in (select private.my_agencies()));
create policy "owner menambah rekening" on public.wallets for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah rekening" on public.wallets for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));

create policy "owner membaca transfer" on public.wallet_transfers for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah transfer" on public.wallet_transfers for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah transfer" on public.wallet_transfers for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
