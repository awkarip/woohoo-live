-- Keuangan tahap 3: aturan gaji dan slip gaji host. Semuanya hanya untuk owner.
-- Angkanya dihitung aplikasi (src/domain/payroll.ts). Database menjaga hak akses, slip yang sudah
-- dibayar, dan kecocokan slip dengan kasnya.

create table public.payroll_rules (
  agency_id uuid primary key references public.agencies (id),
  -- Isinya diperiksa aplikasi. Lihat src/domain/payroll-rules.ts.
  rules jsonb not null check (jsonb_typeof(rules) = 'object')
);

create table public.payslips (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  host_id uuid not null,
  month date not null check (extract(day from month) = 1),
  -- Kosong berarti memakai skema koin.
  base_override bigint check (base_override between 0 and 1000000000000),
  saweria bigint not null default 0 check (saweria between 0 and 1000000000000),
  extra_bonus bigint not null default 0 check (extra_bonus between 0 and 1000000000000),
  tax bigint not null default 0 check (tax between 0 and 1000000000000),
  advance bigint not null default 0 check (advance between 0 and 1000000000000),
  note text not null default '',
  paid_on date,
  -- Isi slip saat dibayar, supaya tidak berubah kalau aturan atau data live-nya diubah.
  detail jsonb,
  unique (agency_id, id),
  unique (agency_id, code),
  unique (agency_id, host_id, month),
  check ((paid_on is null) = (detail is null)),
  foreign key (agency_id, host_id) references public.hosts (agency_id, id)
);

alter table public.cash_transactions
  add column payslip_id uuid,
  add foreign key (agency_id, payslip_id) references public.payslips (agency_id, id);
create index cash_transactions_payslip_idx on public.cash_transactions (agency_id, payslip_id) where payslip_id is not null;

create trigger assign_code before insert on public.payslips
  for each row execute function private.assign_code('G', '4');
create trigger keep_identity before update on public.payslips
  for each row execute function private.keep_identity();
create trigger write_audit after insert or update or delete on public.payslips
  for each row execute function private.write_audit();
create trigger write_audit after insert or update or delete on public.payroll_rules
  for each row execute function private.write_audit();

create function private.guard_paid_payslip() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.paid_on is not null then
    raise exception 'Slip % sudah dibayar, jadi tidak bisa diubah.', old.code;
  end if;
  return new;
end $$;
create trigger guard_paid_payslip before update on public.payslips
  for each row execute function private.guard_paid_payslip();

-- Sama seperti sebelumnya, ditambah pemeriksaan slip. Officer tidak bisa membaca payslips,
-- jadi tidak bisa mencatat kas atas nama slip gaji.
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
  if new.payout_month is not null and new.type <> 'income' then
    raise exception 'Pencairan TikTok harus memakai kategori uang masuk.';
  end if;
  return new;
end $$;

-- Menyimpan --------------------------------------------------------------------

create function public.save_payroll_rules(p_agency_id uuid, p_rules jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.payroll_rules (agency_id, rules) values (p_agency_id, p_rules)
  on conflict (agency_id) do update set rules = excluded.rules
$$;

create function public.save_payslip(p_agency_id uuid, p_host_id uuid, p_month date, p_input jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.payslips (agency_id, host_id, month, base_override, saweria, extra_bonus, tax, advance, note)
  values (
    p_agency_id, p_host_id, p_month, (p_input ->> 'base_override')::bigint, (p_input ->> 'saweria')::bigint,
    (p_input ->> 'extra_bonus')::bigint, (p_input ->> 'tax')::bigint, (p_input ->> 'advance')::bigint, p_input ->> 'note'
  )
  on conflict (agency_id, host_id, month) do update set
    base_override = excluded.base_override, saweria = excluded.saweria, extra_bonus = excluded.extra_bonus,
    tax = excluded.tax, advance = excluded.advance, note = excluded.note
$$;

-- Uang keluarnya sebesar gaji bersih ditambah potongan kasbon, lalu potongannya masuk lagi sebagai
-- pelunasan kasbon. Saldo berkurang sebesar gaji bersih, dan biaya gaji di laba rugi tetap utuh.
create function public.pay_payslip(
  p_agency_id uuid, p_host_id uuid, p_month date, p_paid_on date, p_detail jsonb, p_description text,
  p_wallet_id uuid, p_category_id uuid, p_repay_category_id uuid, p_repayments jsonb
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  slip public.payslips;
  net bigint := (p_detail #>> '{amounts,net}')::bigint;
  host_name text;
  repayment record;
  repaid bigint := 0;
begin
  insert into public.payslips (agency_id, host_id, month) values (p_agency_id, p_host_id, p_month)
  on conflict (agency_id, host_id, month) do nothing;
  -- Dikunci, supaya dua klik bersamaan tidak membayar dua kali.
  select * into slip from public.payslips
  where agency_id = p_agency_id and host_id = p_host_id and month = p_month for update;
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

  select name into host_name from public.hosts where id = p_host_id;
  insert into public.cash_transactions
    (agency_id, transaction_date, description, category_id, amount, wallet_id, payee, reference, payslip_id)
  values (p_agency_id, p_paid_on, p_description, p_category_id, net + slip.advance, p_wallet_id, left(host_name, 100), slip.code, slip.id);

  for repayment in select * from jsonb_to_recordset(p_repayments) as r (debt_id uuid, amount bigint) loop
    if not exists (
      select 1 from public.debts where id = repayment.debt_id and host_id = p_host_id and kind = 'advance'
    ) then
      raise exception 'Kasbon ini bukan milik host tersebut.';
    end if;
    insert into public.cash_transactions
      (agency_id, transaction_date, description, category_id, amount, wallet_id, payee, reference, debt_id, payslip_id)
    values (
      p_agency_id, p_paid_on, 'Potong kasbon, ' || p_description, p_repay_category_id, repayment.amount, p_wallet_id,
      left(host_name, 100), slip.code, repayment.debt_id, slip.id
    );
    repaid := repaid + repayment.amount;
  end loop;
  if repaid <> slip.advance then
    raise exception 'Potongan kasbon tidak cocok dengan slipnya.';
  end if;

  update public.payslips set paid_on = p_paid_on, detail = p_detail where id = slip.id;
end $$;

-- Hak akses --------------------------------------------------------------------

revoke all on public.payroll_rules, public.payslips from anon, authenticated;
revoke all on function
  private.guard_paid_payslip(), public.save_payroll_rules(uuid, jsonb), public.save_payslip(uuid, uuid, date, jsonb),
  public.pay_payslip(uuid, uuid, date, date, jsonb, text, uuid, uuid, uuid, jsonb)
from public, anon, authenticated;
grant execute on function
  public.save_payroll_rules(uuid, jsonb), public.save_payslip(uuid, uuid, date, jsonb),
  public.pay_payslip(uuid, uuid, date, date, jsonb, text, uuid, uuid, uuid, jsonb)
to authenticated;

grant select, insert, update, delete on public.payroll_rules, public.payslips to service_role;
grant select on public.payroll_rules, public.payslips to authenticated;
grant insert (agency_id, rules), update (rules) on public.payroll_rules to authenticated;
grant insert (agency_id, host_id, month, base_override, saweria, extra_bonus, tax, advance, note),
  update (base_override, saweria, extra_bonus, tax, advance, note, paid_on, detail)
  on public.payslips to authenticated;
-- Hanya saat kasnya dibuat, jadi tidak bisa dipindah ke slip lain.
grant insert (payslip_id) on public.cash_transactions to authenticated;

alter table public.payroll_rules enable row level security;
alter table public.payslips enable row level security;
create policy "owner membaca aturan gaji" on public.payroll_rules for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah aturan gaji" on public.payroll_rules for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah aturan gaji" on public.payroll_rules for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner membaca slip gaji" on public.payslips for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah slip gaji" on public.payslips for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah slip gaji" on public.payslips for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
