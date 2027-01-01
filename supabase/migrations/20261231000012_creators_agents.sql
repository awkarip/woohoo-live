-- Host luar dan sub agent.
-- Akunnya tidak dipegang agensi, jadi hasil live mereka bukan omzet. Agensi hanya menerima komisi
-- dari TikTok, lalu membayar bonus target. Akun yang dipegang agensi tetap di tiktok_accounts.

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  name text not null check (btrim(name) <> ''),
  -- Agen senior yang membinanya.
  parent_id uuid check (parent_id <> id),
  note text not null default '',
  status text not null default 'AKTIF' check (status in ('AKTIF', 'NONAKTIF')),
  unique (agency_id, id),
  unique (agency_id, code),
  unique (agency_id, name),
  foreign key (agency_id, parent_id) references public.agents (agency_id, id)
);
create trigger assign_code before insert on public.agents
  for each row execute function private.assign_code('SA', '2');
create trigger keep_identity before update on public.agents
  for each row execute function private.keep_identity();
create trigger write_audit after insert or update or delete on public.agents
  for each row execute function private.write_audit();

create table public.creators (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  name text not null check (btrim(name) <> ''),
  username text not null check (username <> '' and username = lower(btrim(username))),
  agent_id uuid,
  note text not null default '',
  status text not null default 'AKTIF' check (status in ('AKTIF', 'NONAKTIF')),
  unique (agency_id, id),
  unique (agency_id, code),
  unique (agency_id, username),
  foreign key (agency_id, agent_id) references public.agents (agency_id, id)
);
create index creators_agent_idx on public.creators (agency_id, agent_id);
create trigger assign_code before insert on public.creators
  for each row execute function private.assign_code('HL', '3');
create trigger keep_identity before update on public.creators
  for each row execute function private.keep_identity();
create trigger write_audit after insert or update or delete on public.creators
  for each row execute function private.write_audit();

-- Satu akun tidak boleh aktif di dua daftar, supaya hasilnya tidak dihitung dua kali.
-- Security definer: officer yang menambah akun tidak bisa membaca daftar host luar.
create function private.check_account_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'NONAKTIF' then
    return new;
  end if;
  if tg_table_name = 'creators' then
    if exists (select 1 from public.tiktok_accounts
               where agency_id = new.agency_id and username = new.username and status <> 'NONAKTIF') then
      raise exception '@% masih terdaftar sebagai akun agensi. Nonaktifkan dulu di Host & Akun.', new.username;
    end if;
  elsif exists (select 1 from public.creators
                where agency_id = new.agency_id and username = new.username and status <> 'NONAKTIF') then
    raise exception '@% masih terdaftar sebagai akun host luar.', new.username;
  end if;
  return new;
end $$;
create trigger check_account_owner before insert or update on public.creators
  for each row execute function private.check_account_owner();
create trigger check_account_owner before insert or update on public.tiktok_accounts
  for each row execute function private.check_account_owner();

create table public.bonus_rules (
  agency_id uuid primary key references public.agencies (id),
  rules jsonb not null check (jsonb_typeof(rules) = 'object')
);
create trigger write_audit after insert or update or delete on public.bonus_rules
  for each row execute function private.write_audit();

-- Satu baris per host luar atau sub agent per bulan.
create table public.partner_slips (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  creator_id uuid,
  agent_id uuid,
  month date not null check (extract(day from month) = 1),
  -- Hasil sebulan dari Backstage, untuk host luar.
  diamonds bigint not null default 0 check (diamonds between 0 and 1000000000000),
  days smallint not null default 0 check (days between 0 and 31),
  live_min integer not null default 0 check (live_min between 0 and 44640),
  -- Komisi dalam rupiah yang diterima agensi dari akun ini.
  commission bigint not null default 0 check (commission between 0 and 1000000000000),
  -- Bayaran sub agent, diisi owner karena belum ada rumusnya.
  amount bigint not null default 0 check (amount between 0 and 1000000000000),
  note text not null default '',
  paid_on date,
  detail jsonb,
  unique (agency_id, id),
  unique (agency_id, code),
  unique (agency_id, creator_id, month),
  unique (agency_id, agent_id, month),
  check (num_nonnulls(creator_id, agent_id) = 1),
  check ((paid_on is null) = (detail is null)),
  foreign key (agency_id, creator_id) references public.creators (agency_id, id),
  foreign key (agency_id, agent_id) references public.agents (agency_id, id)
);
create trigger assign_code before insert on public.partner_slips
  for each row execute function private.assign_code('B', '4');
create trigger keep_identity before update on public.partner_slips
  for each row execute function private.keep_identity();
create trigger write_audit after insert or update or delete on public.partner_slips
  for each row execute function private.write_audit();

-- Komisi boleh diisi belakangan, karena angkanya sering baru keluar setelah bonus dibayar.
create function private.guard_paid_partner_slip() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.paid_on is not null and to_jsonb(new) - 'commission' <> to_jsonb(old) - 'commission' then
    raise exception 'Slip % sudah dibayar, jadi hanya komisinya yang bisa diubah.', old.code;
  end if;
  return new;
end $$;
create trigger guard_paid_partner_slip before update on public.partner_slips
  for each row execute function private.guard_paid_partner_slip();

alter table public.cash_transactions
  add column partner_slip_id uuid,
  add foreign key (agency_id, partner_slip_id) references public.partner_slips (agency_id, id);
create index cash_transactions_partner_idx on public.cash_transactions (agency_id, partner_slip_id) where partner_slip_id is not null;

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
  if auth.uid() is not null and tg_op = 'INSERT' and new.partner_slip_id is not null
     and not exists (select 1 from public.partner_slips where id = new.partner_slip_id and agency_id = new.agency_id) then
    raise exception 'Slip bonus tidak ditemukan. Muat ulang halaman.';
  end if;
  if new.payout_month is not null and new.type <> 'income' then
    raise exception 'Pencairan TikTok harus memakai kategori uang masuk.';
  end if;
  return new;
end $$;

-- Menyimpan --------------------------------------------------------------------

create function public.save_bonus_rules(p_agency_id uuid, p_rules jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.bonus_rules (agency_id, rules) values (p_agency_id, p_rules)
  on conflict (agency_id) do update set rules = excluded.rules
$$;

-- Salah satu dari p_creator_id dan p_agent_id kosong.
create function public.save_partner_slip(p_agency_id uuid, p_creator_id uuid, p_agent_id uuid, p_month date, p_input jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  i public.partner_slips := jsonb_populate_record(null::public.partner_slips, p_input);
begin
  update public.partner_slips set
    diamonds = i.diamonds, days = i.days, live_min = i.live_min, commission = i.commission, amount = i.amount, note = i.note
  where agency_id = p_agency_id and month = p_month and (creator_id = p_creator_id or agent_id = p_agent_id);
  if not found then
    insert into public.partner_slips (agency_id, creator_id, agent_id, month, diamonds, days, live_min, commission, amount, note)
    values (p_agency_id, p_creator_id, p_agent_id, p_month, i.diamonds, i.days, i.live_min, i.commission, i.amount, i.note);
  end if;
end $$;

-- p_seen adalah isian yang dipakai menghitung, supaya slip yang baru saja diubah tidak terbayar salah.
create function public.pay_partner_slip(
  p_agency_id uuid, p_creator_id uuid, p_agent_id uuid, p_month date, p_paid_on date, p_detail jsonb, p_seen jsonb,
  p_description text, p_wallet_id uuid, p_category_id uuid
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  slip public.partner_slips;
  net bigint := (p_detail ->> 'net')::bigint;
  person text;
begin
  -- Dikunci, supaya dua klik bersamaan tidak membayar dua kali.
  select * into slip from public.partner_slips
  where agency_id = p_agency_id and month = p_month and (creator_id = p_creator_id or agent_id = p_agent_id) for update;
  if not found then
    raise exception 'Isi dulu hasil bulan ini.';
  end if;
  if slip.paid_on is not null then
    raise exception 'Slip % sudah dibayar.', slip.code;
  end if;
  if net is null or net <= 0 then
    raise exception 'Tidak ada yang perlu dibayar.';
  end if;
  if not to_jsonb(slip) @> p_seen or (slip.agent_id is not null and net <> slip.amount) then
    raise exception 'Slip ini baru saja diubah. Muat ulang halaman.';
  end if;
  if not exists (
    select 1 from public.cash_categories
    where id = p_category_id and agency_id = p_agency_id and type = 'expense' and is_sensitive
  ) then
    raise exception 'Bonus harus memakai kategori uang keluar yang hanya bisa dilihat owner.';
  end if;
  select coalesce(
    (select name from public.creators where id = p_creator_id), (select name from public.agents where id = p_agent_id)
  ) into person;
  insert into public.cash_transactions
    (agency_id, transaction_date, description, category_id, amount, wallet_id, payee, reference, partner_slip_id)
  values (p_agency_id, p_paid_on, p_description, p_category_id, net, p_wallet_id, left(person, 100), slip.code, slip.id);
  update public.partner_slips set paid_on = p_paid_on, detail = p_detail where id = slip.id;
end $$;

-- Hak akses: hanya owner ---------------------------------------------------------

revoke all on public.agents, public.creators, public.bonus_rules, public.partner_slips from anon, authenticated;
revoke all on function
  private.check_account_owner(), private.guard_paid_partner_slip(), public.save_bonus_rules(uuid, jsonb),
  public.save_partner_slip(uuid, uuid, uuid, date, jsonb),
  public.pay_partner_slip(uuid, uuid, uuid, date, date, jsonb, jsonb, text, uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.save_bonus_rules(uuid, jsonb), public.save_partner_slip(uuid, uuid, uuid, date, jsonb),
  public.pay_partner_slip(uuid, uuid, uuid, date, date, jsonb, jsonb, text, uuid, uuid)
to authenticated;

grant select, insert, update, delete on public.agents, public.creators, public.bonus_rules, public.partner_slips to service_role;
grant select on public.agents, public.creators, public.bonus_rules, public.partner_slips to authenticated;
grant insert (agency_id, name, parent_id, note, status), update (name, parent_id, note, status) on public.agents to authenticated;
grant insert (agency_id, name, username, agent_id, note, status), update (name, username, agent_id, note, status)
  on public.creators to authenticated;
grant insert (agency_id, rules), update (rules) on public.bonus_rules to authenticated;
grant insert (agency_id, creator_id, agent_id, month, diamonds, days, live_min, commission, amount, note),
  update (diamonds, days, live_min, commission, amount, note, paid_on, detail)
  on public.partner_slips to authenticated;
grant insert (partner_slip_id) on public.cash_transactions to authenticated;

alter table public.agents enable row level security;
create policy "owner membaca sub agent" on public.agents for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah sub agent" on public.agents for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah sub agent" on public.agents for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
alter table public.creators enable row level security;
create policy "owner membaca host luar" on public.creators for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah host luar" on public.creators for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah host luar" on public.creators for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
alter table public.bonus_rules enable row level security;
create policy "owner membaca aturan bonus" on public.bonus_rules for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah aturan bonus" on public.bonus_rules for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah aturan bonus" on public.bonus_rules for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
alter table public.partner_slips enable row level security;
create policy "owner membaca slip bonus" on public.partner_slips for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah slip bonus" on public.partner_slips for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah slip bonus" on public.partner_slips for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
