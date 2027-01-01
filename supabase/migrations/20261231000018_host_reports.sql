-- Login host dan laporan setelah live.
-- Host sengaja tidak dimasukkan ke members, karena semua anggota bisa membaca data agensi lewat my_agencies().
-- Host hanya bisa membaca laporannya sendiri, dan menulis lewat submit_live_report().

create table public.host_logins (
  user_id uuid primary key references auth.users (id),
  agency_id uuid not null references public.agencies (id),
  host_id uuid not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  unique (agency_id, host_id),
  foreign key (agency_id, host_id) references public.hosts (agency_id, id)
);

create table public.live_reports (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  host_id uuid not null,
  report_date date not null,
  account_id uuid not null,
  start_min smallint not null check (start_min between 0 and 1439),
  duration_min smallint not null check (duration_min between 1 and 1440),
  peak_viewers integer not null check (peak_viewers between 0 and 100000000),
  diamonds bigint not null check (diamonds between 0 and 100000000),
  usd numeric(12, 2) not null check (usd between 0 and 1000000),
  reward_pct numeric(5, 2) not null check (reward_pct between 0 and 100),
  new_followers integer not null check (new_followers between 0 and 100000000),
  -- Kosong berarti tidak ada pelanggaran.
  violation text not null default '' check (length(violation) <= 200),
  note text not null default '' check (length(note) <= 300),
  photo_viewership text not null,
  photo_rewards_top text not null,
  photo_rewards_bottom text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text not null default '' check (status <> 'rejected' or btrim(review_note) <> ''),
  -- Sesi yang angkanya diisi dari laporan ini. Kosong kalau sesinya sudah diketik manual.
  session_id uuid,
  created_at timestamptz not null default now(),
  unique (agency_id, id),
  unique (agency_id, host_id, report_date, account_id, start_min),
  foreign key (agency_id, host_id) references public.hosts (agency_id, id),
  foreign key (agency_id, account_id) references public.tiktok_accounts (agency_id, id),
  foreign key (agency_id, session_id) references public.live_sessions (agency_id, id)
);
create index live_reports_date_idx on public.live_reports (agency_id, report_date);
create index live_reports_pending_idx on public.live_reports (agency_id) where status = 'pending';

create trigger write_audit after insert or update or delete on public.host_logins
  for each row execute function private.write_audit();
create trigger write_audit after insert or update or delete on public.live_reports
  for each row execute function private.write_audit();
create trigger guard_closed_month before insert or update or delete on public.live_reports
  for each row execute function private.guard_closed_month('report_date');

-- Host yang sedang login. Host nonaktif langsung kehilangan akses.
-- Security definer: host tidak boleh membaca host_logins, hosts, atau agencies secara langsung.
create function private.my_host() returns table (agency_id uuid, host_id uuid)
language sql stable security definer set search_path = '' as $$
  select l.agency_id, l.host_id from public.host_logins l
  join public.agencies a on a.id = l.agency_id
  join public.hosts h on h.agency_id = l.agency_id and h.id = l.host_id
  where l.user_id = auth.uid() and l.status = 'active' and a.status = 'active' and h.status <> 'NONAKTIF'
$$;

-- Security definer dengan alasan yang sama. Isinya hanya nama host itu sendiri dan agensinya.
create function public.my_host_profile()
returns table (agency_id uuid, host_id uuid, host_name text, agency_name text)
language sql stable security definer set search_path = '' as $$
  select m.agency_id, m.host_id, h.name, a.name
  from private.my_host() m
  join public.hosts h on h.id = m.host_id
  join public.agencies a on a.id = m.agency_id
$$;

-- Akun yang bisa dipilih host. Hanya ID dan username, yang terakhir dipakai ditandai.
create function public.my_host_accounts()
returns table (id uuid, username text, is_last boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.username, t.id is not distinct from (
    select a.account_id from public.live_sessions s
    join public.live_session_accounts a on a.session_id = s.id and a.slot = 1
    where s.agency_id = m.agency_id and s.host_id = m.host_id and a.account_id is not null
    order by s.session_date desc limit 1
  )
  from private.my_host() m
  join public.tiktok_accounts t on t.agency_id = m.agency_id and t.status <> 'NONAKTIF'
  order by t.username
$$;

-- Mengirim laporan baru, atau memperbaiki yang ditolak. Tanggal laporan lama tidak berubah.
-- Security definer: host tidak punya izin menulis, jadi status dan hasil pemeriksaan tidak bisa dia isi sendiri.
create function public.submit_live_report(p_id uuid, p_report jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me record;
  r record;
  today date := (now() at time zone 'Asia/Jakarta')::date;
  photo text;
begin
  select * into me from private.my_host();
  if not found then
    raise exception 'Akun ini tidak bisa mengirim laporan. Hubungi talent manager.';
  end if;
  select * into r from jsonb_to_record(p_report) as x(
    report_date date, account_id uuid, start_min smallint, duration_min smallint, peak_viewers integer, diamonds bigint,
    usd numeric, reward_pct numeric, new_followers integer, violation text, note text,
    photo_viewership text, photo_rewards_top text, photo_rewards_bottom text
  );
  if not exists (
    select 1 from public.tiktok_accounts t
    where t.agency_id = me.agency_id and t.id = r.account_id and t.status <> 'NONAKTIF'
  ) then
    raise exception 'Akun tidak ditemukan. Muat ulang halaman.';
  end if;
  foreach photo in array array[r.photo_viewership, r.photo_rewards_top, r.photo_rewards_bottom] loop
    if photo is not null and photo not like me.agency_id || '/' || me.host_id || '/%' then
      raise exception 'Foto tidak valid. Pilih ulang fotonya.';
    end if;
  end loop;

  if p_id is null then
    if r.report_date is null or r.report_date > today or r.report_date < today - 7 then
      raise exception 'Laporan hanya bisa untuk 7 hari terakhir.';
    end if;
    insert into public.live_reports (
      agency_id, host_id, report_date, account_id, start_min, duration_min, peak_viewers, diamonds, usd, reward_pct,
      new_followers, violation, note, photo_viewership, photo_rewards_top, photo_rewards_bottom
    ) values (
      me.agency_id, me.host_id, r.report_date, r.account_id, r.start_min, r.duration_min, r.peak_viewers, r.diamonds, r.usd,
      r.reward_pct, r.new_followers, r.violation, r.note, r.photo_viewership, r.photo_rewards_top, r.photo_rewards_bottom
    );
    return;
  end if;

  update public.live_reports set
    account_id = r.account_id, start_min = r.start_min, duration_min = r.duration_min, peak_viewers = r.peak_viewers,
    diamonds = r.diamonds, usd = r.usd, reward_pct = r.reward_pct, new_followers = r.new_followers,
    violation = r.violation, note = r.note,
    photo_viewership = coalesce(r.photo_viewership, photo_viewership),
    photo_rewards_top = coalesce(r.photo_rewards_top, photo_rewards_top),
    photo_rewards_bottom = coalesce(r.photo_rewards_bottom, photo_rewards_bottom),
    status = 'pending', review_note = ''
  where id = p_id and agency_id = me.agency_id and host_id = me.host_id and status = 'rejected';
  if not found then
    raise exception 'Laporan ini tidak bisa diubah lagi.';
  end if;
end $$;

-- Menyetujui atau menolak. p_session berisi sesi yang sudah digabung, atau null kalau Input Live tidak diubah.
-- p_applied adalah jumlah laporan hari itu yang sudah masuk saat p_session dihitung, supaya dua persetujuan
-- bersamaan tidak saling menimpa.
-- Security definer: izin mengubah live_reports tidak diberikan langsung, karena host memakai role yang sama.
create function public.review_live_report(
  p_id uuid, p_result text, p_note text, p_session_id uuid, p_session jsonb, p_applied integer
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  report public.live_reports;
  target uuid;
begin
  select * into report from public.live_reports
  where id = p_id and status = 'pending' and agency_id in (select private.my_agencies())
  for update;
  if not found then
    raise exception 'Laporan ini sudah diperiksa atau tidak ditemukan. Muat ulang halaman.';
  end if;
  if p_result not in ('approved', 'rejected') then
    raise exception 'Hasil pemeriksaan tidak valid.';
  end if;

  if p_result = 'approved' and p_session is not null then
    perform 1 from public.hosts where id = report.host_id for update;
    if (select count(*) from public.live_reports o
        where o.agency_id = report.agency_id and o.host_id = report.host_id and o.report_date = report.report_date
          and o.session_id is not null) <> p_applied then
      raise exception 'Laporan lain dari host ini baru saja disetujui. Muat ulang halaman.';
    end if;
    if p_session_id is null then
      perform public.save_live_sessions(
        report.agency_id, report.report_date,
        jsonb_build_array(p_session || jsonb_build_object('host_id', report.host_id))
      );
    elsif exists (
      select 1 from public.live_sessions s where s.id = p_session_id and s.agency_id = report.agency_id
        and s.host_id = report.host_id and s.session_date = report.report_date
    ) then
      perform public.update_live_session(p_session_id, p_session);
    else
      raise exception 'Data live berubah. Muat ulang halaman.';
    end if;
    select id into target from public.live_sessions
    where agency_id = report.agency_id and host_id = report.host_id and session_date = report.report_date;
  end if;

  update public.live_reports set status = p_result, review_note = p_note, session_id = target where id = p_id;
end $$;

alter table public.host_logins enable row level security;
alter table public.live_reports enable row level security;
revoke all on public.host_logins, public.live_reports from anon, authenticated;
revoke all on function private.my_host(), public.my_host_profile(), public.my_host_accounts(),
  public.submit_live_report(uuid, jsonb), public.review_live_report(uuid, text, text, uuid, jsonb, integer)
  from public, anon, authenticated;
grant execute on function private.my_host(), public.my_host_profile(), public.my_host_accounts(),
  public.submit_live_report(uuid, jsonb), public.review_live_report(uuid, text, text, uuid, jsonb, integer)
  to authenticated;
grant select, insert, update, delete on public.host_logins, public.live_reports to service_role;
grant select on public.host_logins, public.live_reports to authenticated;

create policy "owner membaca login host" on public.host_logins for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "anggota membaca laporan" on public.live_reports for select to authenticated
  using (agency_id in (select private.my_agencies()));
create policy "host membaca laporannya sendiri" on public.live_reports for select to authenticated
  using ((agency_id, host_id) in (select m.agency_id, m.host_id from private.my_host() m));

-- Foto bukti. Folder pertama agensi, folder kedua host. Tidak bisa ditimpa atau dihapus.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('live-reports', 'live-reports', false, 2097152, array['image/jpeg']);

create policy "anggota membaca foto laporan" on storage.objects for select to authenticated
  using (bucket_id = 'live-reports' and (storage.foldername(name))[1] in (select a::text from private.my_agencies() a));
create policy "host menambah foto laporannya" on storage.objects for insert to authenticated
  with check (bucket_id = 'live-reports' and ((storage.foldername(name))[1], (storage.foldername(name))[2]) in (
    select m.agency_id::text, m.host_id::text from private.my_host() m
  ));
