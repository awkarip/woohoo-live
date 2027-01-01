-- Jadwal milik sendiri, untuk halaman awal host dan karyawan setelah login.

-- Akun tim milik karyawan siapa. Kosong kalau belum disambungkan owner.
alter table public.members
  add column staff_id uuid,
  add constraint members_staff_fkey foreign key (agency_id, staff_id) references public.staff (agency_id, id),
  add constraint members_staff_key unique (agency_id, staff_id);
grant update (staff_id) on public.members to authenticated;

-- Security definer: host tidak boleh membaca tabel jadwal, dan karyawan tidak boleh membaca jadwal karyawan lain.
-- Orangnya selalu dari akun yang login, jadi tidak ada parameter untuk memilih orang lain.
create function public.my_schedule(p_from date, p_to date)
returns table (work_date date, start_min smallint, end_min smallint, mark text)
language sql stable security definer set search_path = '' as $$
  select s.work_date, s.start_min, s.end_min, s.mark
  from public.attendance_schedules s
  where s.work_date between p_from and least(p_to, p_from + 62)
    and (
      (s.agency_id, s.host_id) in (select h.agency_id, h.host_id from private.my_host() h)
      or (s.agency_id, s.staff_id) in (
        select m.agency_id, m.staff_id from public.members m
        join public.agencies a on a.id = m.agency_id
        join public.staff k on k.agency_id = m.agency_id and k.id = m.staff_id
        where m.user_id = (select auth.uid()) and m.status = 'active' and a.status = 'active' and k.status = 'AKTIF'
      )
    )
  order by s.work_date
$$;
revoke all on function public.my_schedule(date, date) from public, anon, authenticated;
grant execute on function public.my_schedule(date, date) to authenticated;
