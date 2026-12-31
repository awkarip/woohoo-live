-- Hak akses. Mulai dari tolak semua, lalu dibuka satu per satu.
-- GRANT menentukan kolom dan perintah apa yang boleh, RLS menentukan baris mana yang boleh.
-- Tidak ada izin hapus, kecuali akun di dalam sesi (dipakai saat akun 2 dibatalkan).

-- Agensi pengguna yang sedang login. Pengguna atau agensi nonaktif tidak mendapat apa pun.
-- Security definer: tanpa ini, policy members akan memanggil dirinya sendiri terus-menerus.
create function private.my_agencies() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.agency_id from public.members m
  join public.agencies a on a.id = m.agency_id
  where m.user_id = auth.uid() and m.status = 'active' and a.status = 'active'
$$;

create function private.my_owned_agencies() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.agency_id from public.members m
  join public.agencies a on a.id = m.agency_id
  where m.user_id = auth.uid() and m.role = 'owner' and m.status = 'active' and a.status = 'active'
$$;

-- Laporan ----------------------------------------------------------------------

-- Saldo di awal bulan: saldo awal pertama ditambah semua transaksi sebelum bulan itu.
-- Security invoker: officer tidak bisa membaca monthly_closings, jadi hasilnya kosong.
create function public.opening_balance_for(p_agency_id uuid, p_month date) returns numeric
language sql stable security invoker set search_path = '' as $$
  with first_month as (
    select month, opening_balance from public.monthly_closings
    where agency_id = p_agency_id and opening_balance is not null
    order by month limit 1
  )
  select f.opening_balance + coalesce((
    select sum(case when t.type = 'income' then t.qty * t.amount else -t.qty * t.amount end)
    from public.cash_transactions t
    where t.agency_id = p_agency_id and t.transaction_date >= f.month and t.transaction_date < p_month
  ), 0)
  from first_month f where f.month <= p_month
$$;

-- Akun dan jadwal terakhir tiap host sebelum tanggal tertentu.
create function public.last_sessions_before(p_agency_id uuid, p_date date)
returns table (host_id uuid, account_id uuid, schedule_min smallint)
language sql stable security invoker set search_path = '' as $$
  select distinct on (s.host_id) s.host_id, a.account_id, s.schedule_min
  from public.live_sessions s
  join public.live_session_accounts a on a.session_id = s.id and a.slot = 1 and a.account_id is not null
  where s.agency_id = p_agency_id and s.session_date < p_date
  order by s.host_id, s.session_date desc
$$;

-- Cabut semua izin bawaan ------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;

grant usage on schema public, private to authenticated, service_role;
grant execute on function private.my_agencies(), private.my_owned_agencies() to authenticated;
grant execute on function private.assert_month_open(uuid, date) to authenticated, service_role;
grant execute on function public.opening_balance_for(uuid, date) to authenticated, service_role;
grant execute on function public.last_sessions_before(uuid, date) to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
-- Log tidak bisa diubah atau dihapus lewat API, termasuk memakai secret key.
revoke insert, update, delete on public.audit_logs from service_role;

-- Izin per kolom ---------------------------------------------------------------

grant select on
  public.agencies, public.members, public.hosts, public.tiktok_accounts, public.live_sessions,
  public.live_session_accounts, public.cash_categories, public.cash_transactions,
  public.exchange_rates, public.monthly_closings, public.audit_logs
to authenticated;

grant update (name, role, status) on public.members to authenticated;

grant insert (agency_id, name, type, status, note), update (name, type, status, note)
  on public.hosts to authenticated;
grant insert (agency_id, username, status, note), update (username, status, note)
  on public.tiktok_accounts to authenticated;

grant insert (agency_id, session_date, host_id, status, schedule_min, check_in_min, note),
  update (session_date, host_id, status, schedule_min, check_in_min, note)
  on public.live_sessions to authenticated;
grant insert (agency_id, session_id, slot, account_id, duration_min, coins, usd, violation),
  update (slot, account_id, duration_min, coins, usd, violation), delete
  on public.live_session_accounts to authenticated;

grant insert (agency_id, name, type, group_name, is_sensitive), update (name, type, group_name, is_sensitive)
  on public.cash_categories to authenticated;
grant insert (agency_id, transaction_date, description, category_id, qty, amount, note),
  update (transaction_date, description, category_id, qty, amount, note)
  on public.cash_transactions to authenticated;

grant insert (agency_id, month, usd_rate), update (usd_rate) on public.exchange_rates to authenticated;
grant insert (agency_id, month, opening_balance, closed_at), update (opening_balance, closed_at)
  on public.monthly_closings to authenticated;

-- RLS --------------------------------------------------------------------------

alter table public.agencies enable row level security;
alter table public.members enable row level security;
alter table public.hosts enable row level security;
alter table public.tiktok_accounts enable row level security;
alter table public.live_sessions enable row level security;
alter table public.live_session_accounts enable row level security;
alter table public.cash_categories enable row level security;
alter table public.cash_transactions enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.monthly_closings enable row level security;
alter table public.audit_logs enable row level security;
alter table private.code_counters enable row level security;

create policy "anggota membaca agensinya" on public.agencies for select to authenticated
  using (id in (select private.my_agencies()));

create policy "membaca diri sendiri atau anggota agensi milik owner" on public.members for select to authenticated
  using (
    (user_id = (select auth.uid()) and agency_id in (select private.my_agencies()))
    or agency_id in (select private.my_owned_agencies())
  );
create policy "owner mengubah anggota lain" on public.members for update to authenticated
  using (agency_id in (select private.my_owned_agencies()) and user_id <> (select auth.uid()))
  with check (agency_id in (select private.my_owned_agencies()) and user_id <> (select auth.uid()));

-- Tabel yang boleh dibaca, ditambah, dan diubah semua anggota.
do $$
declare
  shared text;
begin
  foreach shared in array array['hosts', 'tiktok_accounts', 'live_sessions', 'live_session_accounts'] loop
    execute format('create policy "anggota membaca" on public.%I for select to authenticated
      using (agency_id in (select private.my_agencies()))', shared);
    execute format('create policy "anggota menambah" on public.%I for insert to authenticated
      with check (agency_id in (select private.my_agencies()))', shared);
    execute format('create policy "anggota mengubah" on public.%I for update to authenticated
      using (agency_id in (select private.my_agencies()))
      with check (agency_id in (select private.my_agencies()))', shared);
  end loop;
end $$;
create policy "anggota menghapus akun dari sesi" on public.live_session_accounts for delete to authenticated
  using (agency_id in (select private.my_agencies()));

create policy "officer hanya membaca kategori biasa" on public.cash_categories for select to authenticated
  using (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and not is_sensitive)
  );
create policy "owner menambah kategori" on public.cash_categories for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah kategori" on public.cash_categories for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));

-- Subquery ke cash_categories ikut kena RLS di atas, jadi kas dengan kategori sensitif tertutup untuk officer.
create policy "membaca kas sesuai kategori" on public.cash_transactions for select to authenticated
  using (agency_id in (select private.my_agencies()) and category_id in (select id from public.cash_categories));
create policy "menambah kas sesuai kategori" on public.cash_transactions for insert to authenticated
  with check (agency_id in (select private.my_agencies()) and category_id in (select id from public.cash_categories));
create policy "mengubah kas sesuai kategori" on public.cash_transactions for update to authenticated
  using (agency_id in (select private.my_agencies()) and category_id in (select id from public.cash_categories))
  with check (agency_id in (select private.my_agencies()) and category_id in (select id from public.cash_categories));

create policy "anggota membaca kurs" on public.exchange_rates for select to authenticated
  using (agency_id in (select private.my_agencies()));
create policy "owner menambah kurs" on public.exchange_rates for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah kurs" on public.exchange_rates for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));

create policy "owner membaca saldo" on public.monthly_closings for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah saldo" on public.monthly_closings for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah saldo" on public.monthly_closings for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));

create policy "owner membaca log" on public.audit_logs for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
