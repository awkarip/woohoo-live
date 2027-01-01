-- Role tim: owner, manager (dulu bernama officer), talent_manager, dan production.
-- my_agencies() sekarang hanya untuk yang boleh dilihat semua role: daftar host, status live, absensi host, dan jadwalnya.
-- Hasil live dan kas memakai dua function di bawah. Login host tetap di host_logins, bukan di sini.

alter table public.members drop constraint members_role_check;
update public.members set role = 'manager' where role = 'officer';
alter table public.members add constraint members_role_check
  check (role in ('owner', 'manager', 'talent_manager', 'production'));

-- Yang boleh membaca hasil live, mengisinya, dan memeriksa laporan host.
-- Security definer dengan alasan yang sama seperti my_agencies().
create function private.my_live_agencies() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.agency_id from public.members m
  join public.agencies a on a.id = m.agency_id
  where m.user_id = auth.uid() and m.role in ('owner', 'manager', 'talent_manager') and m.status = 'active' and a.status = 'active'
$$;

-- Yang boleh membuka kas. Kategori rahasia tetap hanya untuk owner.
create function private.my_cash_agencies() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.agency_id from public.members m
  join public.agencies a on a.id = m.agency_id
  where m.user_id = auth.uid() and m.role in ('owner', 'manager') and m.status = 'active' and a.status = 'active'
$$;

revoke all on function private.my_live_agencies(), private.my_cash_agencies() from public, anon, authenticated;
grant execute on function private.my_live_agencies(), private.my_cash_agencies() to authenticated;

-- Live -------------------------------------------------------------------------

alter policy "anggota menambah" on public.hosts with check (agency_id in (select private.my_live_agencies()));
alter policy "anggota mengubah" on public.hosts
  using (agency_id in (select private.my_live_agencies())) with check (agency_id in (select private.my_live_agencies()));
alter policy "anggota menambah" on public.live_sessions with check (agency_id in (select private.my_live_agencies()));
alter policy "anggota mengubah" on public.live_sessions
  using (agency_id in (select private.my_live_agencies())) with check (agency_id in (select private.my_live_agencies()));
alter policy "anggota membaca" on public.tiktok_accounts using (agency_id in (select private.my_live_agencies()));
alter policy "anggota menambah" on public.tiktok_accounts with check (agency_id in (select private.my_live_agencies()));
alter policy "anggota mengubah" on public.tiktok_accounts
  using (agency_id in (select private.my_live_agencies())) with check (agency_id in (select private.my_live_agencies()));
alter policy "anggota membaca" on public.live_session_accounts using (agency_id in (select private.my_live_agencies()));
alter policy "anggota menambah" on public.live_session_accounts with check (agency_id in (select private.my_live_agencies()));
alter policy "anggota mengubah" on public.live_session_accounts
  using (agency_id in (select private.my_live_agencies())) with check (agency_id in (select private.my_live_agencies()));
alter policy "anggota menghapus akun dari sesi" on public.live_session_accounts using (agency_id in (select private.my_live_agencies()));
alter policy "anggota membaca hasil pemeriksaan" on public.session_reviews using (agency_id in (select private.my_live_agencies()));
alter policy "anggota membaca kurs" on public.exchange_rates using (agency_id in (select private.my_live_agencies()));
alter policy "anggota membaca laporan" on public.live_reports using (agency_id in (select private.my_live_agencies()));
alter policy "anggota membaca foto laporan" on storage.objects
  using (bucket_id = 'live-reports' and (storage.foldername(name))[1] in (select a::text from private.my_live_agencies() a));

-- Sama seperti sebelumnya, hanya pemeriksanya yang dipersempit.
create or replace function public.review_live_report(
  p_id uuid, p_result text, p_note text, p_session_id uuid, p_session jsonb, p_applied integer
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  report public.live_reports;
  target uuid;
begin
  select * into report from public.live_reports
  where id = p_id and status = 'pending' and agency_id in (select private.my_live_agencies())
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

-- Absensi: semua role membaca, tapi Tim Produksi tidak mengubah -------------------

alter policy "menambah koreksi" on public.attendance_corrections
  with check (agency_id in (select private.my_owned_agencies()) or (agency_id in (select private.my_live_agencies()) and host_id is not null));
alter policy "mengubah koreksi" on public.attendance_corrections
  using (agency_id in (select private.my_owned_agencies()) or (agency_id in (select private.my_live_agencies()) and host_id is not null))
  with check (agency_id in (select private.my_owned_agencies()) or (agency_id in (select private.my_live_agencies()) and host_id is not null));
alter policy "menghapus koreksi" on public.attendance_corrections
  using (agency_id in (select private.my_owned_agencies()) or (agency_id in (select private.my_live_agencies()) and host_id is not null));
alter policy "menambah jadwal" on public.attendance_schedules
  with check (agency_id in (select private.my_owned_agencies()) or (agency_id in (select private.my_live_agencies()) and host_id is not null));
alter policy "mengubah jadwal" on public.attendance_schedules
  using (agency_id in (select private.my_owned_agencies()) or (agency_id in (select private.my_live_agencies()) and host_id is not null))
  with check (agency_id in (select private.my_owned_agencies()) or (agency_id in (select private.my_live_agencies()) and host_id is not null));
alter policy "menghapus jadwal" on public.attendance_schedules
  using (agency_id in (select private.my_owned_agencies()) or (agency_id in (select private.my_live_agencies()) and host_id is not null));
alter policy "anggota menambah warna hari" on public.schedule_day_colors with check (agency_id in (select private.my_live_agencies()));
alter policy "anggota mengubah warna hari" on public.schedule_day_colors using (agency_id in (select private.my_live_agencies())) with check (agency_id in (select private.my_live_agencies()));
alter policy "anggota menghapus warna hari" on public.schedule_day_colors using (agency_id in (select private.my_live_agencies()));

-- Kas --------------------------------------------------------------------------

alter policy "officer hanya membaca kategori biasa" on public.cash_categories
  using (agency_id in (select private.my_owned_agencies()) or (agency_id in (select private.my_cash_agencies()) and not is_sensitive));
alter policy "officer hanya membaca kategori biasa" on public.cash_categories rename to "manager hanya membaca kategori biasa";
alter policy "membaca kas sesuai kategori" on public.cash_transactions
  using (agency_id in (select private.my_cash_agencies()) and category_id in (select id from public.cash_categories));
alter policy "menambah kas sesuai kategori" on public.cash_transactions
  with check (agency_id in (select private.my_cash_agencies()) and category_id in (select id from public.cash_categories));
alter policy "mengubah kas sesuai kategori" on public.cash_transactions
  using (agency_id in (select private.my_cash_agencies()) and category_id in (select id from public.cash_categories))
  with check (agency_id in (select private.my_cash_agencies()) and category_id in (select id from public.cash_categories));
alter policy "anggota membaca rekening" on public.wallets using (agency_id in (select private.my_cash_agencies()));

-- Login host -------------------------------------------------------------------
-- Owner bisa menonaktifkannya. Akunnya sendiri dibuat server dengan secret key, setelah memeriksa pembuatnya owner.

grant update (status) on public.host_logins to authenticated;
create policy "owner mengubah login host" on public.host_logins for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
