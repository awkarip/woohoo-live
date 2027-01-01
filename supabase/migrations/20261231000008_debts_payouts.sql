-- Keuangan tahap 2: piutang, hutang, kasbon, dan pencairan TikTok.
-- Pembayaran tidak punya tabel sendiri. Pembayaran adalah transaksi kas yang menunjuk tagihannya,
-- jadi saldo, laba rugi, tutup buku, dan log otomatis ikut benar.

-- receivable = piutang, payable = hutang, advance = kasbon.
create table public.debts (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  kind text not null check (kind in ('receivable', 'payable', 'advance')),
  host_id uuid,
  -- Dipakai kalau bukan host.
  party text not null default '',
  issue_date date not null,
  due_date date,
  amount bigint not null check (amount between 1 and 1000000000000),
  note text not null default '',
  status text not null default 'AKTIF' check (status in ('AKTIF', 'BATAL')),
  unique (agency_id, id),
  unique (agency_id, code),
  check (host_id is not null or btrim(party) <> ''),
  check (host_id is null or kind = 'advance'),
  check (due_date is null or due_date >= issue_date),
  foreign key (agency_id, host_id) references public.hosts (agency_id, id)
);
create index debts_date_idx on public.debts (agency_id, issue_date);
create index debts_host_idx on public.debts (agency_id, host_id);

alter table public.cash_transactions
  add column debt_id uuid,
  -- Bulan live yang dibayar TikTok, bukan bulan uangnya masuk.
  add column payout_month date check (extract(day from payout_month) = 1),
  add column payout_usd numeric(12, 2) check (payout_usd > 0),
  add check (payout_usd is null or payout_month is not null),
  add foreign key (agency_id, debt_id) references public.debts (agency_id, id);
create index cash_transactions_debt_idx on public.cash_transactions (agency_id, debt_id) where debt_id is not null;
create index cash_transactions_payout_idx on public.cash_transactions (agency_id, payout_month) where payout_month is not null;

-- Pemeriksaan ------------------------------------------------------------------

-- Namanya diawali "v" supaya jalan setelah prepare_cash mengisi tipe.
-- Security invoker: officer tidak bisa membaca debts, jadi tidak bisa membayar tagihan.
create function private.validate_links() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and tg_op = 'INSERT' and new.debt_id is not null
     and not exists (select 1 from public.debts where id = new.debt_id and agency_id = new.agency_id) then
    raise exception 'Tagihan tidak ditemukan. Muat ulang halaman.';
  end if;
  if new.payout_month is not null and new.type <> 'income' then
    raise exception 'Pencairan TikTok harus memakai kategori uang masuk.';
  end if;
  return new;
end $$;
create trigger validate_links before insert or update on public.cash_transactions
  for each row execute function private.validate_links();

-- Security definer: hasilnya tidak boleh tergantung baris yang terlihat pengguna, misalnya
-- saat officer mengubah kas yang ternyata pembayaran tagihan.
create function private.check_debt() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target_id uuid := case when tg_table_name = 'debts' then new.id else (to_jsonb(new) ->> 'debt_id')::uuid end;
  d public.debts;
  principal numeric;
  paid numeric;
  wrong_category boolean;
begin
  if target_id is null then
    return null;
  end if;
  -- Dikunci, supaya dua pembayaran bersamaan tidak bisa melebihi sisa tagihan.
  select * into d from public.debts where id = target_id for update;

  select
    coalesce(sum(t.qty * t.amount) filter (where t.type = case d.kind when 'payable' then 'income' else 'expense' end), 0),
    coalesce(sum(t.qty * t.amount) filter (where t.type = case d.kind when 'payable' then 'expense' else 'income' end), 0),
    coalesce(bool_or(c.in_profit_loss or not c.is_sensitive), false)
  into principal, paid, wrong_category
  from public.cash_transactions t
  join public.cash_categories c on c.id = t.category_id
  where t.debt_id = target_id;

  if d.status = 'BATAL' and principal + paid > 0 then
    raise exception '% sudah punya transaksi kas, jadi tidak bisa dibatalkan.', d.code;
  end if;
  if paid > d.amount then
    raise exception 'Pembayaran % melebihi jumlah tagihannya.', d.code;
  end if;
  if principal <> 0 and principal <> d.amount then
    raise exception 'Uang awal % harus sama dengan jumlah tagihannya. Ubah lewat halaman Keuangan.', d.code;
  end if;
  if d.kind = 'advance' and wrong_category then
    raise exception 'Kasbon harus memakai kategori yang hanya bisa dilihat owner dan di luar laba rugi.';
  end if;
  return null;
end $$;
create constraint trigger check_debt after insert or update on public.debts
  deferrable initially immediate for each row execute function private.check_debt();
create constraint trigger check_debt after insert or update on public.cash_transactions
  deferrable initially immediate for each row execute function private.check_debt();

create trigger assign_code before insert on public.debts
  for each row execute function private.assign_code('P', '4');
create trigger keep_identity before update on public.debts
  for each row execute function private.keep_identity();
create trigger write_audit after insert or update or delete on public.debts
  for each row execute function private.write_audit();

-- Menyimpan --------------------------------------------------------------------

-- Kasbon baru sekaligus mencatat uang keluarnya: dua-duanya masuk, atau tidak sama sekali.
-- p_wallet_id kosong berarti uangnya sudah tercatat di Kas, atau memang tidak ada uang yang pindah.
create function public.save_debt(p_agency_id uuid, p_id uuid, p_debt jsonb, p_wallet_id uuid, p_category_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  d public.debts;
  party_name text;
begin
  set constraints all deferred;
  if p_id is null then
    insert into public.debts (agency_id, kind, host_id, party, issue_date, due_date, amount, note, status)
    values (
      p_agency_id, p_debt ->> 'kind', (p_debt ->> 'host_id')::uuid, p_debt ->> 'party', (p_debt ->> 'issue_date')::date,
      (p_debt ->> 'due_date')::date, (p_debt ->> 'amount')::bigint, p_debt ->> 'note', p_debt ->> 'status'
    )
    returning * into d;
    if p_wallet_id is not null then
      select coalesce((select h.name from public.hosts h where h.id = d.host_id), d.party) into party_name;
      insert into public.cash_transactions
        (agency_id, transaction_date, description, category_id, amount, wallet_id, payee, debt_id)
      values (p_agency_id, d.issue_date, d.code || ' ' || party_name, p_category_id, d.amount, p_wallet_id, left(party_name, 100), d.id);
    end if;
  else
    update public.debts set
      host_id = (p_debt ->> 'host_id')::uuid,
      party = p_debt ->> 'party',
      issue_date = (p_debt ->> 'issue_date')::date,
      due_date = (p_debt ->> 'due_date')::date,
      amount = (p_debt ->> 'amount')::bigint,
      note = p_debt ->> 'note',
      status = p_debt ->> 'status'
    where id = p_id and agency_id = p_agency_id
    returning * into d;
    if not found then
      raise exception 'Data tidak ditemukan. Muat ulang halaman.';
    end if;
    -- Uang awalnya ikut berubah, supaya kas dan tagihan tetap sama.
    update public.cash_transactions set qty = 1, amount = d.amount
    where debt_id = d.id and type = case d.kind when 'payable' then 'income' else 'expense' end
      and qty * amount <> d.amount;
  end if;
  set constraints all immediate;
end $$;

-- Laporan ----------------------------------------------------------------------

-- Semua tagihan yang belum lunas, ditambah yang lunas tapi masih ada kegiatannya sejak p_since.
create function public.debts_since(p_agency_id uuid, p_since date) returns setof public.debts
language sql stable security invoker set search_path = '' as $$
  select d.* from public.debts d
  where d.agency_id = p_agency_id and (
    d.issue_date >= p_since
    or exists (select 1 from public.cash_transactions t where t.debt_id = d.id and t.transaction_date >= p_since)
    or (d.status = 'AKTIF' and d.amount > coalesce((
      select sum(t.qty * t.amount) from public.cash_transactions t
      where t.debt_id = d.id and t.type = case d.kind when 'payable' then 'expense' else 'income' end
    ), 0))
  )
$$;

-- USD hasil live dan uang yang sudah cair, per bulan live. p_from dan p_to tanggal 1.
create function public.payout_totals(p_agency_id uuid, p_from date, p_to date)
returns table (month date, live_usd numeric, paid_usd numeric, paid_amount numeric)
language sql stable security invoker set search_path = '' as $$
  with live as (
    select date_trunc('month', s.session_date)::date as month, sum(a.usd) as usd
    from public.live_sessions s
    join public.live_session_accounts a on a.session_id = s.id
    where s.agency_id = p_agency_id and s.session_date >= p_from and s.session_date < p_to + interval '1 month'
    group by 1
  ), paid as (
    select t.payout_month as month, sum(t.payout_usd) as usd, sum(t.qty * t.amount) as amount
    from public.cash_transactions t
    where t.agency_id = p_agency_id and t.payout_month between p_from and p_to
    group by 1
  )
  select coalesce(l.month, p.month), coalesce(l.usd, 0), coalesce(p.usd, 0), coalesce(p.amount, 0)
  from live l full join paid p on p.month = l.month
$$;

-- Hak akses: tagihan hanya untuk owner ------------------------------------------

revoke all on public.debts from anon, authenticated;
revoke all on function
  private.validate_links(), private.check_debt(), public.save_debt(uuid, uuid, jsonb, uuid, uuid),
  public.debts_since(uuid, date), public.payout_totals(uuid, date, date)
from public, anon, authenticated;
grant execute on function
  public.save_debt(uuid, uuid, jsonb, uuid, uuid), public.debts_since(uuid, date), public.payout_totals(uuid, date, date)
to authenticated;

grant select, insert, update, delete on public.debts to service_role;
grant select on public.debts to authenticated;
grant insert (agency_id, kind, host_id, party, issue_date, due_date, amount, note, status),
  update (host_id, party, issue_date, due_date, amount, note, status)
  on public.debts to authenticated;
-- debt_id hanya diisi saat kasnya dibuat, jadi pembayaran tidak bisa dipindah ke tagihan lain.
grant insert (debt_id, payout_month, payout_usd), update (payout_month, payout_usd)
  on public.cash_transactions to authenticated;

alter table public.debts enable row level security;
create policy "owner membaca tagihan" on public.debts for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah tagihan" on public.debts for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah tagihan" on public.debts for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
