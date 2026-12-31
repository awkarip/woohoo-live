-- Aturan yang harus berlaku dari pintu mana pun data masuk.
-- Schema private tidak dibuka lewat API. Function di sini memakai security definer hanya kalau
-- harus membaca atau menulis tabel yang tidak boleh diakses pengguna.
-- auth.uid() kosong berarti perubahan dari script impor atau developer, bukan dari pengguna.

create schema private;

-- Kode berurutan ---------------------------------------------------------------

create table private.code_counters (
  agency_id uuid not null references public.agencies (id),
  prefix text not null,
  last_number integer not null,
  primary key (agency_id, prefix)
);

-- Security definer: pengguna tidak boleh mengubah penghitung secara langsung.
-- Nomor hanya naik, jadi kode tidak pernah dipakai ulang.
create function private.assign_code() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  code_prefix text := tg_argv[0];
  min_digits integer := tg_argv[1]::integer;
  next_number integer;
  digits text;
begin
  if auth.uid() is null and new.code <> '' then
    -- Impor membawa kode lama. Penghitung menyesuaikan supaya nomor berikutnya tidak bentrok.
    if new.code !~ ('^' || code_prefix || '[0-9]+$') then
      raise exception 'Kode % tidak sesuai pola %.', new.code, code_prefix;
    end if;
    insert into private.code_counters as c (agency_id, prefix, last_number)
    values (new.agency_id, code_prefix, substr(new.code, length(code_prefix) + 1)::integer)
    on conflict (agency_id, prefix) do update set last_number = greatest(c.last_number, excluded.last_number);
    return new;
  end if;

  insert into private.code_counters as c (agency_id, prefix, last_number)
  values (new.agency_id, code_prefix, 1)
  on conflict (agency_id, prefix) do update set last_number = c.last_number + 1
  returning last_number into next_number;
  digits := next_number::text;
  new.code := code_prefix || repeat('0', greatest(0, min_digits - length(digits))) || digits;
  return new;
end $$;

create trigger assign_code before insert on public.hosts
  for each row execute function private.assign_code('H', '2');
create trigger assign_code before insert on public.tiktok_accounts
  for each row execute function private.assign_code('AK', '2');
create trigger assign_code before insert on public.live_sessions
  for each row execute function private.assign_code('S', '4');
create trigger assign_code before insert on public.cash_transactions
  for each row execute function private.assign_code('K', '4');

-- Kode dan agensi tidak pernah berubah -----------------------------------------

create function private.keep_identity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.agency_id <> old.agency_id or new.code <> old.code then
    raise exception 'Kode dan agensi tidak boleh diubah.';
  end if;
  return new;
end $$;

create trigger keep_identity before update on public.hosts
  for each row execute function private.keep_identity();
create trigger keep_identity before update on public.tiktok_accounts
  for each row execute function private.keep_identity();
create trigger keep_identity before update on public.live_sessions
  for each row execute function private.keep_identity();
create trigger keep_identity before update on public.cash_transactions
  for each row execute function private.keep_identity();

-- Bulan yang sudah tutup buku --------------------------------------------------

-- Security definer: officer tidak boleh membaca monthly_closings, tapi aturannya tetap berlaku.
create function private.assert_month_open(target_agency uuid, target_date date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.monthly_closings
    where agency_id = target_agency
      and month = date_trunc('month', target_date)::date
      and closed_at is not null
  ) then
    raise exception 'Bulan % sudah tutup buku.', to_char(target_date, 'MM/YYYY');
  end if;
end $$;

-- Nama kolom tanggal dikirim sebagai argumen trigger.
create function private.guard_closed_month() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    perform private.assert_month_open(old.agency_id, (to_jsonb(old) ->> tg_argv[0])::date);
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  perform private.assert_month_open(new.agency_id, (to_jsonb(new) ->> tg_argv[0])::date);
  return new;
end $$;

create trigger guard_closed_month before insert or update or delete on public.live_sessions
  for each row execute function private.guard_closed_month('session_date');
create trigger guard_closed_month before insert or update or delete on public.cash_transactions
  for each row execute function private.guard_closed_month('transaction_date');
create trigger guard_closed_month before insert or update or delete on public.exchange_rates
  for each row execute function private.guard_closed_month('month');

create function private.guard_closed_session() returns trigger
language plpgsql set search_path = '' as $$
declare
  target_agency uuid;
  target_date date;
begin
  -- Lama dan baru diperiksa, supaya hasil tidak bisa dipindah ke sesi lain.
  for target_agency, target_date in
    select s.agency_id, s.session_date from public.live_sessions s
    where s.id in (
      case when tg_op <> 'INSERT' then old.session_id end,
      case when tg_op <> 'DELETE' then new.session_id end
    )
  loop
    perform private.assert_month_open(target_agency, target_date);
  end loop;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger guard_closed_month before insert or update or delete on public.live_session_accounts
  for each row execute function private.guard_closed_session();

create function private.guard_opening_balance() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.closed_at is not null and new.closed_at is not null
     and new.opening_balance is distinct from old.opening_balance then
    raise exception 'Bulan % sudah tutup buku.', to_char(old.month, 'MM/YYYY');
  end if;
  return new;
end $$;

create trigger guard_opening_balance before update on public.monthly_closings
  for each row execute function private.guard_opening_balance();

-- Isi sesi: berlaku untuk input dan perubahan oleh pengguna, bukan untuk impor --

create function private.clear_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.needs_review := false;
  end if;
  return new;
end $$;

create trigger clear_review before insert or update on public.live_sessions
  for each row execute function private.clear_review();
create trigger clear_review before insert or update on public.cash_transactions
  for each row execute function private.clear_review();

-- Diperiksa di akhir transaksi, karena sesi dan akunnya disimpan lewat dua perintah.
-- Security definer: hasil pemeriksaan tidak boleh tergantung baris yang terlihat pengguna.
create function private.check_session() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target_id uuid;
  s record;
  a record;
begin
  if auth.uid() is null then
    return null;
  end if;
  if tg_table_name = 'live_sessions' then
    target_id := new.id;
  else
    target_id := case when tg_op = 'DELETE' then old.session_id else new.session_id end;
  end if;

  select ls.status, ls.check_in_min, h.name as host_name into s
  from public.live_sessions ls
  join public.hosts h on h.id = ls.host_id
  where ls.id = target_id;
  if not found then
    return null;
  end if;

  select
    count(*) filter (where slot = 1 and account_id is not null) as first_account,
    count(*) filter (where account_id is null or coalesce(duration_min, 0) = 0) as incomplete,
    count(*) filter (where coins > 0 or usd > 0 or coalesce(duration_min, 0) > 0) as with_result
  into a
  from public.live_session_accounts where session_id = target_id;

  if s.status is null then
    raise exception '%: pilih status.', s.host_name;
  elsif s.status = 'HADIR' then
    if s.check_in_min is null then raise exception '%: isi jam masuk.', s.host_name; end if;
    if a.first_account = 0 then raise exception '%: pilih akun.', s.host_name; end if;
    if a.incomplete > 0 then raise exception '%: isi akun dan durasi live.', s.host_name; end if;
  elsif s.check_in_min is not null or a.with_result > 0 then
    raise exception '%: host tidak hadir tidak boleh punya jam masuk, durasi, koin, atau USD.', s.host_name;
  end if;
  return null;
end $$;

create constraint trigger check_session after insert or update on public.live_sessions
  deferrable initially deferred for each row execute function private.check_session();
create constraint trigger check_session after insert or update or delete on public.live_session_accounts
  deferrable initially deferred for each row execute function private.check_session();

-- Kas: tipe mengikuti kategori saat pengguna memilih kategori ------------------

create function private.prepare_cash() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' or new.category_id <> old.category_id then
    select c.type into new.type from public.cash_categories c
    where c.id = new.category_id and c.agency_id = new.agency_id;
    if new.type is null then raise exception 'Pilih kategori dari daftar.'; end if;
  end if;
  if btrim(new.description) = '' then raise exception 'Keterangan wajib diisi.'; end if;
  if new.amount = 0 then raise exception 'Nominal harus lebih dari 0.'; end if;
  return new;
end $$;

create trigger prepare_cash before insert or update on public.cash_transactions
  for each row execute function private.prepare_cash();

-- Audit log --------------------------------------------------------------------

-- Security definer: tidak ada pengguna yang boleh menulis log secara langsung.
create function private.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  before_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  after_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  if before_row is not distinct from after_row then
    return null;
  end if;
  insert into public.audit_logs (agency_id, actor_id, table_name, action, before_data, after_data)
  values (
    coalesce(after_row ->> 'agency_id', before_row ->> 'agency_id')::uuid,
    auth.uid(), tg_table_name, tg_op, before_row, after_row
  );
  return null;
end $$;

do $$
declare
  audited text;
begin
  foreach audited in array array[
    'members', 'hosts', 'tiktok_accounts', 'live_sessions', 'live_session_accounts',
    'cash_categories', 'cash_transactions', 'exchange_rates', 'monthly_closings'
  ] loop
    execute format(
      'create trigger write_audit after insert or update or delete on public.%I
         for each row execute function private.write_audit()', audited);
  end loop;
end $$;
