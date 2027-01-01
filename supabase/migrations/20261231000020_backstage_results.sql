-- Hasil sebulan per akun dari ekspor TikTok LIVE Backstage. Hanya pembanding, bukan uang masuk.
-- Username yang belum dikenal tetap disimpan, lalu dikenali sendiri setelah ditambahkan ke daftar.

create table public.backstage_results (
  agency_id uuid not null references public.agencies (id),
  month date not null check (extract(day from month) = 1),
  username text not null check (username <> '' and username = lower(btrim(username))),
  diamonds bigint not null check (diamonds between 0 and 1000000000000),
  live_min integer check (live_min between 0 and 44640),
  days smallint check (days between 0 and 31),
  primary key (agency_id, month, username)
);
create trigger write_audit after insert or update or delete on public.backstage_results
  for each row execute function private.write_audit();

-- Impor ulang menimpa akun yang sama. Slip bonus host luar ikut diisi, kecuali yang sudah dibayar.
create function public.import_backstage(p_agency_id uuid, p_month date, p_rows jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.backstage_results (agency_id, month, username, diamonds, live_min, days)
  select p_agency_id, p_month, r.username, r.diamonds, r.live_min, r.days
  from jsonb_to_recordset(p_rows) as r (username text, diamonds bigint, live_min integer, days smallint)
  on conflict (agency_id, month, username) do update
    set diamonds = excluded.diamonds, live_min = excluded.live_min, days = excluded.days;

  insert into public.partner_slips (agency_id, creator_id, month, diamonds, live_min, days)
  select p_agency_id, c.id, p_month, r.diamonds, coalesce(r.live_min, 0), coalesce(r.days, 0)
  from jsonb_to_recordset(p_rows) as r (username text, diamonds bigint, live_min integer, days smallint)
  join public.creators c on c.agency_id = p_agency_id and c.username = r.username and c.status = 'AKTIF'
  where not exists (select 1 from public.partner_slips s where s.agency_id = p_agency_id and s.creator_id = c.id and s.month = p_month);

  update public.partner_slips s
  set diamonds = r.diamonds, live_min = coalesce(r.live_min, s.live_min), days = coalesce(r.days, s.days)
  from jsonb_to_recordset(p_rows) as r (username text, diamonds bigint, live_min integer, days smallint)
  join public.creators c on c.agency_id = p_agency_id and c.username = r.username and c.status = 'AKTIF'
  where s.agency_id = p_agency_id and s.creator_id = c.id and s.month = p_month and s.paid_on is null;
end $$;

-- Hak akses: hanya owner, karena isinya termasuk host luar.
revoke all on public.backstage_results from anon, authenticated;
revoke all on function public.import_backstage(uuid, date, jsonb) from public, anon, authenticated;
grant execute on function public.import_backstage(uuid, date, jsonb) to authenticated;
grant select, insert, update, delete on public.backstage_results to service_role;
grant select on public.backstage_results to authenticated;
grant insert (agency_id, month, username, diamonds, live_min, days), update (diamonds, live_min, days) on public.backstage_results to authenticated;

alter table public.backstage_results enable row level security;
create policy "owner membaca data backstage" on public.backstage_results for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah data backstage" on public.backstage_results for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah data backstage" on public.backstage_results for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
