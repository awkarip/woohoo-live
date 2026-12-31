-- Menyimpan sesi beserta akunnya dalam satu transaksi: semua masuk, atau tidak sama sekali.
-- Security invoker: RLS dan izin per kolom tetap berlaku untuk pengguna yang memanggil.
-- Pesan raise exception di sini ditampilkan apa adanya ke pengguna.

create function private.insert_session_accounts(p_agency_id uuid, p_session_id uuid, p_accounts jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.live_session_accounts
    (agency_id, session_id, slot, account_id, duration_min, coins, usd, violation)
  select p_agency_id, p_session_id, a.slot, a.account_id, a.duration_min, a.coins, a.usd, a.violation
  from jsonb_to_recordset(p_accounts) as a(
    slot smallint, account_id uuid, duration_min integer, coins bigint, usd numeric, violation text
  )
$$;

create function public.save_live_sessions(p_agency_id uuid, p_date date, p_sessions jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  item record;
  existing_name text;
  new_id uuid;
  saved integer := 0;
begin
  -- Pemeriksaan ditunda sampai akhir function, karena sesi dan akunnya ditulis terpisah.
  set constraints all deferred;
  for item in
    select * from jsonb_to_recordset(p_sessions) as s(
      host_id uuid, status text, schedule_min smallint, check_in_min smallint, note text, accounts jsonb
    )
  loop
    select h.name into existing_name
    from public.live_sessions s join public.hosts h on h.id = s.host_id
    where s.agency_id = p_agency_id and s.host_id = item.host_id and s.session_date = p_date;
    if found then
      raise exception '% sudah tercatat di tanggal ini. Ubah data yang lama.', existing_name;
    end if;

    insert into public.live_sessions (agency_id, session_date, host_id, status, schedule_min, check_in_min, note)
    values (p_agency_id, p_date, item.host_id, item.status, item.schedule_min, item.check_in_min, item.note)
    returning id into new_id;
    perform private.insert_session_accounts(p_agency_id, new_id, item.accounts);
    saved := saved + 1;
  end loop;

  if saved = 0 then
    raise exception 'Belum ada host yang diisi.';
  end if;
  -- Jalankan check_session sekarang, supaya pesannya kembali sebagai jawaban function ini.
  set constraints all immediate;
  return saved;
end $$;

-- Host dan tanggal tidak bisa diganti lewat function ini.
create function public.update_live_session(p_session_id uuid, p_session jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  target_agency uuid;
begin
  -- Pemeriksaan ditunda sampai akhir function, karena sesi dan akunnya ditulis terpisah.
  set constraints all deferred;
  update public.live_sessions set
    status = p_session ->> 'status',
    schedule_min = (p_session ->> 'schedule_min')::smallint,
    check_in_min = (p_session ->> 'check_in_min')::smallint,
    note = p_session ->> 'note'
  where id = p_session_id
  returning agency_id into target_agency;
  if not found then
    raise exception 'Data tidak ditemukan. Muat ulang halaman.';
  end if;

  delete from public.live_session_accounts where session_id = p_session_id;
  perform private.insert_session_accounts(target_agency, p_session_id, p_session -> 'accounts');
  set constraints all immediate;
end $$;

revoke all on function private.insert_session_accounts(uuid, uuid, jsonb) from public, anon;
revoke all on function public.save_live_sessions(uuid, date, jsonb) from public, anon;
revoke all on function public.update_live_session(uuid, jsonb) from public, anon;
grant execute on function private.insert_session_accounts(uuid, uuid, jsonb) to authenticated;
grant execute on function public.save_live_sessions(uuid, date, jsonb) to authenticated;
grant execute on function public.update_live_session(uuid, jsonb) to authenticated;
