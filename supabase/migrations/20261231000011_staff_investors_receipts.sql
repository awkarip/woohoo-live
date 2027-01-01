-- Karyawan selain host, modal investor, dan foto nota.

-- Karyawan ---------------------------------------------------------------------

-- Hanya untuk owner, karena berisi gaji.
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  name text not null check (btrim(name) <> ''),
  position text not null default '',
  -- Bulanan, harian, atau per proyek. Untuk proyek, nilainya diisi tiap bulan di slip.
  pay_type text not null check (pay_type in ('monthly', 'daily', 'project')),
  rate bigint not null default 0 check (rate between 0 and 1000000000000),
  status text not null default 'AKTIF' check (status in ('AKTIF', 'NONAKTIF')),
  unique (agency_id, id),
  unique (agency_id, code),
  unique (agency_id, name)
);
create trigger assign_code before insert on public.staff
  for each row execute function private.assign_code('KR', '2');
create trigger keep_identity before update on public.staff
  for each row execute function private.keep_identity();
create trigger write_audit after insert or update or delete on public.staff
  for each row execute function private.write_audit();

-- Slip karyawan memakai tabel yang sama dengan host, supaya kunci dan kasnya memakai aturan yang sama.
alter table public.payslips
  alter column host_id drop not null,
  add column staff_id uuid,
  -- Hari kerja, untuk yang dibayar harian.
  add column units smallint not null default 0 check (units between 0 and 31),
  add column deduction bigint not null default 0 check (deduction between 0 and 1000000000000),
  add constraint payslips_one_person check (num_nonnulls(host_id, staff_id) = 1),
  add unique (agency_id, staff_id, month),
  add foreign key (agency_id, staff_id) references public.staff (agency_id, id);

-- Kasbon karyawan. Yang bukan host atau karyawan tetap memakai nama.
alter table public.debts
  add column staff_id uuid,
  drop constraint debts_check,
  add constraint debts_person check (
    num_nonnulls(host_id, staff_id) <= 1 and (num_nonnulls(host_id, staff_id) = 1 or btrim(party) <> '')
    and (staff_id is null or kind = 'advance')
  ),
  add foreign key (agency_id, staff_id) references public.staff (agency_id, id);
create index debts_staff_idx on public.debts (agency_id, staff_id) where staff_id is not null;

create or replace function public.save_debt(p_agency_id uuid, p_id uuid, p_debt jsonb, p_wallet_id uuid, p_category_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  d public.debts;
  party_name text;
begin
  set constraints all deferred;
  if p_id is null then
    insert into public.debts (agency_id, kind, host_id, staff_id, party, issue_date, due_date, amount, note, status)
    values (
      p_agency_id, p_debt ->> 'kind', (p_debt ->> 'host_id')::uuid, (p_debt ->> 'staff_id')::uuid,
      p_debt ->> 'party', (p_debt ->> 'issue_date')::date,
      (p_debt ->> 'due_date')::date, (p_debt ->> 'amount')::bigint, p_debt ->> 'note', p_debt ->> 'status'
    )
    returning * into d;
    if p_wallet_id is not null then
      select coalesce((select h.name from public.hosts h where h.id = d.host_id), (select s.name from public.staff s where s.id = d.staff_id), d.party) into party_name;
      insert into public.cash_transactions
        (agency_id, transaction_date, description, category_id, amount, wallet_id, payee, debt_id)
      values (p_agency_id, d.issue_date, d.code || ' ' || party_name, p_category_id, d.amount, p_wallet_id, left(party_name, 100), d.id);
    end if;
  else
    update public.debts set
      host_id = (p_debt ->> 'host_id')::uuid,
      staff_id = (p_debt ->> 'staff_id')::uuid,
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

create function public.save_staff_payslip(p_agency_id uuid, p_staff_id uuid, p_month date, p_input jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.payslips (agency_id, staff_id, month, base_override, units, extra_bonus, deduction, tax, advance, note)
  values (
    p_agency_id, p_staff_id, p_month, (p_input ->> 'base_override')::bigint, (p_input ->> 'units')::smallint,
    (p_input ->> 'extra_bonus')::bigint, (p_input ->> 'deduction')::bigint, (p_input ->> 'tax')::bigint,
    (p_input ->> 'advance')::bigint, p_input ->> 'note'
  )
  on conflict (agency_id, staff_id, month) do update set
    base_override = excluded.base_override, units = excluded.units, extra_bonus = excluded.extra_bonus,
    deduction = excluded.deduction, tax = excluded.tax, advance = excluded.advance, note = excluded.note
$$;

-- Diganti supaya bisa membayar host atau karyawan. Salah satu ID-nya kosong.
drop function public.pay_payslip(uuid, uuid, date, date, jsonb, text, uuid, uuid, uuid, jsonb);
create function public.pay_payslip(
  p_agency_id uuid, p_host_id uuid, p_staff_id uuid, p_month date, p_paid_on date, p_detail jsonb, p_description text,
  p_wallet_id uuid, p_category_id uuid, p_repay_category_id uuid, p_repayments jsonb
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  slip public.payslips;
  net bigint := (p_detail #>> '{amounts,net}')::bigint;
  person text;
  repayment record;
  repaid bigint := 0;
begin
  insert into public.payslips (agency_id, host_id, staff_id, month) values (p_agency_id, p_host_id, p_staff_id, p_month)
  on conflict do nothing;
  -- Dikunci, supaya dua klik bersamaan tidak membayar dua kali.
  select * into slip from public.payslips
  where agency_id = p_agency_id and (host_id = p_host_id or staff_id = p_staff_id) and month = p_month for update;
  if slip.paid_on is not null then
    raise exception 'Slip % sudah dibayar.', slip.code;
  end if;
  if net is null or net < 0 or net + slip.advance = 0 then
    raise exception 'Gaji bersih tidak bisa dibayar.';
  end if;
  if (p_detail #>> '{amounts,advance}')::bigint is distinct from slip.advance then
    raise exception 'Slip ini baru saja diubah. Muat ulang halaman.';
  end if;
  if not exists (
    select 1 from public.cash_categories
    where id = p_category_id and agency_id = p_agency_id and type = 'expense' and is_sensitive
  ) then
    raise exception 'Gaji harus memakai kategori uang keluar yang hanya bisa dilihat owner.';
  end if;

  select coalesce(
    (select name from public.hosts where id = p_host_id), (select name from public.staff where id = p_staff_id)
  ) into person;
  insert into public.cash_transactions
    (agency_id, transaction_date, description, category_id, amount, wallet_id, payee, reference, payslip_id)
  values (p_agency_id, p_paid_on, p_description, p_category_id, net + slip.advance, p_wallet_id, left(person, 100), slip.code, slip.id);

  for repayment in select * from jsonb_to_recordset(p_repayments) as r (debt_id uuid, amount bigint) loop
    if not exists (
      select 1 from public.debts where id = repayment.debt_id and (host_id = p_host_id or staff_id = p_staff_id) and kind = 'advance'
    ) then
      raise exception 'Kasbon ini bukan milik orang tersebut.';
    end if;
    insert into public.cash_transactions
      (agency_id, transaction_date, description, category_id, amount, wallet_id, payee, reference, debt_id, payslip_id)
    values (
      p_agency_id, p_paid_on, 'Potong kasbon, ' || p_description, p_repay_category_id, repayment.amount, p_wallet_id,
      left(person, 100), slip.code, repayment.debt_id, slip.id
    );
    repaid := repaid + repayment.amount;
  end loop;
  if repaid <> slip.advance then
    raise exception 'Potongan kasbon tidak cocok dengan slipnya.';
  end if;

  update public.payslips set paid_on = p_paid_on, detail = p_detail where id = slip.id;
end $$;

-- Investor ---------------------------------------------------------------------

-- Modal masuk dan pengembaliannya adalah transaksi kas dengan investor_id.
create table public.investors (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  name text not null check (btrim(name) <> ''),
  note text not null default '',
  status text not null default 'AKTIF' check (status in ('AKTIF', 'NONAKTIF')),
  unique (agency_id, id),
  unique (agency_id, code),
  unique (agency_id, name)
);
create trigger assign_code before insert on public.investors
  for each row execute function private.assign_code('IV', '2');
create trigger keep_identity before update on public.investors
  for each row execute function private.keep_identity();
create trigger write_audit after insert or update or delete on public.investors
  for each row execute function private.write_audit();

alter table public.cash_transactions
  add column investor_id uuid,
  -- Lokasi foto nota di Storage: agensi/kas/nama file.
  add column receipt_path text,
  add constraint cash_one_link check (num_nonnulls(debt_id, payslip_id, investor_id) <= 1 or investor_id is null),
  add constraint cash_receipt_path check (receipt_path like agency_id::text || '/' || id::text || '/%'),
  add foreign key (agency_id, investor_id) references public.investors (agency_id, id);
create index cash_transactions_investor_idx on public.cash_transactions (agency_id, investor_id) where investor_id is not null;

create or replace function private.validate_links() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and tg_op = 'INSERT' then
    if new.debt_id is not null
       and not exists (select 1 from public.debts where id = new.debt_id and agency_id = new.agency_id) then
      raise exception 'Tagihan tidak ditemukan. Muat ulang halaman.';
    end if;
    if new.payslip_id is not null
       and not exists (select 1 from public.payslips where id = new.payslip_id and agency_id = new.agency_id) then
      raise exception 'Slip gaji tidak ditemukan. Muat ulang halaman.';
    end if;
  end if;
  if auth.uid() is not null and tg_op = 'INSERT' and new.investor_id is not null
     and not exists (select 1 from public.investors where id = new.investor_id and agency_id = new.agency_id) then
    raise exception 'Investor tidak ditemukan. Muat ulang halaman.';
  end if;
  if new.payout_month is not null and new.type <> 'income' then
    raise exception 'Pencairan TikTok harus memakai kategori uang masuk.';
  end if;
  return new;
end $$;

-- Security definer: hasilnya tidak boleh tergantung baris yang terlihat pengguna.
create function private.check_investor() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  balance numeric;
  wrong_category boolean;
begin
  if new.investor_id is null then
    return null;
  end if;
  -- Dikunci, supaya dua pengembalian bersamaan tidak bisa melebihi modalnya.
  perform 1 from public.investors where id = new.investor_id for update;
  select
    sum(case when t.type = 'income' then t.qty * t.amount else -t.qty * t.amount end),
    bool_or(c.in_profit_loss or not c.is_sensitive)
  into balance, wrong_category
  from public.cash_transactions t
  join public.cash_categories c on c.id = t.category_id
  where t.investor_id = new.investor_id;
  if balance < 0 then
    raise exception 'Pengembalian melebihi sisa modal investor.';
  end if;
  if wrong_category then
    raise exception 'Modal investor harus memakai kategori yang hanya bisa dilihat owner dan di luar laba rugi.';
  end if;
  return null;
end $$;
create constraint trigger check_investor after insert or update on public.cash_transactions
  deferrable initially immediate for each row execute function private.check_investor();

-- Hak akses --------------------------------------------------------------------

revoke all on public.staff, public.investors from anon, authenticated;
revoke all on function
  private.check_investor(), public.save_staff_payslip(uuid, uuid, date, jsonb),
  public.pay_payslip(uuid, uuid, uuid, date, date, jsonb, text, uuid, uuid, uuid, jsonb)
from public, anon, authenticated;
grant execute on function
  public.save_staff_payslip(uuid, uuid, date, jsonb),
  public.pay_payslip(uuid, uuid, uuid, date, date, jsonb, text, uuid, uuid, uuid, jsonb)
to authenticated;

grant select, insert, update, delete on public.staff, public.investors to service_role;
grant select on public.staff, public.investors to authenticated;
grant insert (agency_id, name, position, pay_type, rate, status), update (name, position, pay_type, rate, status)
  on public.staff to authenticated;
grant insert (agency_id, name, note, status), update (name, note, status) on public.investors to authenticated;
grant insert (staff_id, units, deduction), update (units, deduction) on public.payslips to authenticated;
grant insert (staff_id), update (staff_id) on public.debts to authenticated;
grant insert (investor_id), update (receipt_path) on public.cash_transactions to authenticated;

alter table public.staff enable row level security;
create policy "owner membaca karyawan" on public.staff for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah karyawan" on public.staff for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah karyawan" on public.staff for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
alter table public.investors enable row level security;
create policy "owner membaca investor" on public.investors for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah investor" on public.investors for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah investor" on public.investors for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));

-- Foto nota --------------------------------------------------------------------

-- Tidak publik. Siapa pun yang boleh melihat transaksinya boleh melihat notanya, jadi nota gaji
-- tetap tertutup untuk officer. Foto lama tidak bisa dihapus atau ditimpa.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 2097152, array['image/jpeg']);

create policy "membaca nota sesuai kas" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and exists (
    select 1 from public.cash_transactions t
    where t.agency_id::text = (storage.foldername(objects.name))[1] and t.id::text = (storage.foldername(objects.name))[2]
  ));
create policy "menambah nota sesuai kas" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and exists (
    select 1 from public.cash_transactions t
    where t.agency_id::text = (storage.foldername(objects.name))[1] and t.id::text = (storage.foldername(objects.name))[2]
  ));
