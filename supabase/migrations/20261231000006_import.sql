-- Impor dari spreadsheet lama. Hanya bisa dipanggil memakai secret key, bukan oleh pengguna.
-- Semua masuk, atau tidak sama sekali. Aman dijalankan ulang: kode yang sudah ada dilewati dan
-- tidak ditimpa, supaya perbaikan yang sudah dibuat di aplikasi tidak hilang.

create function public.import_agency_data(p_agency_id uuid, p_data jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  new_sessions uuid[];
  added jsonb := '{}';
  affected integer;
  unknown_code text;
begin
  insert into public.hosts (agency_id, code, name, type, status, note)
  select p_agency_id, h.code, h.name, h.type, h.status, h.note
  from jsonb_to_recordset(p_data -> 'hosts') as h(code text, name text, type text, status text, note text)
  on conflict (agency_id, code) do nothing;
  get diagnostics affected = row_count;
  added := added || jsonb_build_object('hosts', affected);

  insert into public.tiktok_accounts (agency_id, code, username, status, note)
  select p_agency_id, a.code, a.username, a.status, a.note
  from jsonb_to_recordset(p_data -> 'accounts') as a(code text, username text, status text, note text)
  on conflict (agency_id, code) do nothing;
  get diagnostics affected = row_count;
  added := added || jsonb_build_object('accounts', affected);

  insert into public.cash_categories (agency_id, name, type, group_name, is_sensitive)
  select p_agency_id, c.name, c.type, c.group_name, c.is_sensitive
  from jsonb_to_recordset(p_data -> 'categories') as c(name text, type text, group_name text, is_sensitive boolean)
  on conflict (agency_id, name) do nothing;
  get diagnostics affected = row_count;
  added := added || jsonb_build_object('categories', affected);

  -- Akun yang tidak dikenal harus menggagalkan impor. Tanpa ini akunnya diam-diam menjadi kosong.
  select a.account_code into unknown_code
  from jsonb_to_recordset(p_data -> 'sessions') as s(accounts jsonb),
    jsonb_to_recordset(s.accounts) as a(account_code text)
  where a.account_code is not null and not exists (
    select 1 from public.tiktok_accounts t where t.agency_id = p_agency_id and t.code = a.account_code
  )
  limit 1;
  if found then
    raise exception 'Akun % tidak dikenal.', unknown_code;
  end if;

  with added_sessions as (
    insert into public.live_sessions
      (agency_id, code, session_date, host_id, status, schedule_min, check_in_min, note, needs_review, original_account, source_row)
    select p_agency_id, s.code, s.session_date, h.id, s.status, s.schedule_min, s.check_in_min, s.note, s.needs_review,
      s.original_account, s.source_row
    from jsonb_to_recordset(p_data -> 'sessions') as s(
      code text, session_date date, host_code text, status text, schedule_min smallint, check_in_min smallint,
      note text, needs_review boolean, original_account text, source_row integer
    )
    left join public.hosts h on h.agency_id = p_agency_id and h.code = s.host_code
    on conflict (agency_id, code) do nothing
    returning id
  )
  select coalesce(array_agg(id), '{}') into new_sessions from added_sessions;
  added := added || jsonb_build_object('sessions', cardinality(new_sessions));

  -- Hanya untuk sesi yang baru masuk, supaya akun yang sudah dihapus di aplikasi tidak muncul lagi.
  insert into public.live_session_accounts (agency_id, session_id, slot, account_id, duration_min, coins, usd, violation)
  select p_agency_id, l.id, a.slot, t.id, a.duration_min, a.coins, a.usd, a.violation
  from jsonb_to_recordset(p_data -> 'sessions') as s(code text, accounts jsonb)
  join public.live_sessions l on l.agency_id = p_agency_id and l.code = s.code and l.id = any (new_sessions)
  cross join jsonb_to_recordset(s.accounts) as a(
    slot smallint, account_code text, duration_min integer, coins bigint, usd numeric, violation text
  )
  left join public.tiktok_accounts t on t.agency_id = p_agency_id and t.code = a.account_code;

  insert into public.cash_transactions
    (agency_id, code, transaction_date, description, category_id, type, qty, amount, note, needs_review, source_row)
  select p_agency_id, k.code, k.transaction_date, k.description, c.id, k.type, k.qty, k.amount, k.note, k.needs_review, k.source_row
  from jsonb_to_recordset(p_data -> 'cash') as k(
    code text, transaction_date date, description text, category_name text, type text, qty numeric, amount bigint,
    note text, needs_review boolean, source_row integer
  )
  left join public.cash_categories c on c.agency_id = p_agency_id and c.name = k.category_name
  on conflict (agency_id, code) do nothing;
  get diagnostics affected = row_count;
  added := added || jsonb_build_object('cash', affected);

  insert into public.exchange_rates (agency_id, month, usd_rate)
  select p_agency_id, r.month, r.usd_rate
  from jsonb_to_recordset(p_data -> 'rates') as r(month date, usd_rate numeric)
  on conflict (agency_id, month) do nothing;
  get diagnostics affected = row_count;
  added := added || jsonb_build_object('rates', affected);

  if not exists (
    select 1 from public.monthly_closings where agency_id = p_agency_id and opening_balance is not null
  ) then
    insert into public.monthly_closings (agency_id, month, opening_balance)
    select p_agency_id, o.month, o.amount from jsonb_to_record(p_data -> 'opening') as o(month date, amount bigint)
    where o.month is not null
    on conflict (agency_id, month) do update set opening_balance = excluded.opening_balance;
  end if;
  return added;
end $$;

revoke all on function public.import_agency_data(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.import_agency_data(uuid, jsonb) to service_role;
