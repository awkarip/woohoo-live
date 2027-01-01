-- Jadwal host dan karyawan per tanggal, disusun per minggu di halaman Absensi.

create table public.attendance_schedules (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  host_id uuid,
  staff_id uuid,
  work_date date not null,
  -- Kosong berarti libur, kecuali mark terisi. Belum dijadwalkan berarti tidak ada barisnya.
  start_min smallint check (start_min between 0 and 1439),
  -- Boleh kosong. Lebih kecil dari start_min berarti pulang besoknya.
  end_min smallint check (end_min between 0 and 1439),
  -- Status hari tanpa kehadiran. Kalau orangnya ternyata scan, dia tetap dihitung hadir.
  mark text check (mark in ('IZIN', 'SAKIT', 'TANPA KETERANGAN', 'CUTI', 'PUBLIC HOLIDAY')),
  unique (agency_id, host_id, work_date),
  unique (agency_id, staff_id, work_date),
  check (num_nonnulls(host_id, staff_id) = 1),
  check (end_min is null or (start_min is not null and end_min <> start_min)),
  foreign key (agency_id, host_id) references public.hosts (agency_id, id),
  foreign key (agency_id, staff_id) references public.staff (agency_id, id)
);
create index attendance_schedules_date_idx on public.attendance_schedules (agency_id, work_date);
create trigger guard_closed_month before insert or update or delete on public.attendance_schedules
  for each row execute function private.guard_closed_month('work_date');
create trigger write_audit after insert or update or delete on public.attendance_schedules
  for each row execute function private.write_audit();

-- Semua masuk atau tidak sama sekali. Hanya kotak yang diubah yang dikirim, supaya isian orang lain tidak tertimpa.
-- p_cells: [{"host_id", "staff_id", "work_date", "kind": "start" | "off" | "mark" | "unmark" | "clear", "start_min", "end_min", "mark"}]
-- "mark" mempertahankan jam yang sudah dijadwalkan, dan "unmark" memakainya lagi.
create function public.save_attendance_schedules(p_agency_id uuid, p_cells jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.attendance_schedules s
  using jsonb_to_recordset(p_cells) as c(host_id uuid, staff_id uuid, work_date date, kind text)
  where s.agency_id = p_agency_id and s.work_date = c.work_date and (s.host_id = c.host_id or s.staff_id = c.staff_id)
    and (c.kind = 'clear' or (c.kind = 'unmark' and s.mark is not null and s.start_min is null));

  update public.attendance_schedules s set mark = null
  from jsonb_to_recordset(p_cells) as c(host_id uuid, staff_id uuid, work_date date, kind text)
  where s.agency_id = p_agency_id and s.work_date = c.work_date and (s.host_id = c.host_id or s.staff_id = c.staff_id)
    and c.kind = 'unmark' and s.mark is not null;

  insert into public.attendance_schedules as s (agency_id, host_id, work_date, start_min, end_min, mark)
  select p_agency_id, c.host_id, c.work_date,
    case when c.kind = 'start' then c.start_min end, case when c.kind = 'start' then c.end_min end, case when c.kind = 'mark' then c.mark end
  from jsonb_to_recordset(p_cells) as c(host_id uuid, work_date date, kind text, start_min smallint, end_min smallint, mark text)
  where c.kind in ('start', 'off', 'mark') and c.host_id is not null
  on conflict (agency_id, host_id, work_date) do update set
    start_min = case when excluded.mark is null then excluded.start_min else s.start_min end,
    end_min = case when excluded.mark is null then excluded.end_min else s.end_min end,
    mark = excluded.mark;

  insert into public.attendance_schedules as s (agency_id, staff_id, work_date, start_min, end_min, mark)
  select p_agency_id, c.staff_id, c.work_date,
    case when c.kind = 'start' then c.start_min end, case when c.kind = 'start' then c.end_min end, case when c.kind = 'mark' then c.mark end
  from jsonb_to_recordset(p_cells) as c(staff_id uuid, work_date date, kind text, start_min smallint, end_min smallint, mark text)
  where c.kind in ('start', 'off', 'mark') and c.staff_id is not null
  on conflict (agency_id, staff_id, work_date) do update set
    start_min = case when excluded.mark is null then excluded.start_min else s.start_min end,
    end_min = case when excluded.mark is null then excluded.end_min else s.end_min end,
    mark = excluded.mark;
end $$;

alter table public.attendance_schedules enable row level security;
revoke all on public.attendance_schedules from anon, authenticated;
revoke all on function public.save_attendance_schedules(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_attendance_schedules(uuid, jsonb) to authenticated;
grant select, insert, update, delete on public.attendance_schedules to service_role;
grant select, delete on public.attendance_schedules to authenticated;
grant insert (agency_id, host_id, staff_id, work_date, start_min, end_min, mark), update (start_min, end_min, mark) on public.attendance_schedules to authenticated;

-- Officer hanya mengatur jadwal host, karena daftar karyawan tertutup untuknya.
create policy "membaca jadwal" on public.attendance_schedules for select to authenticated
  using (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and host_id is not null)
  );
create policy "menambah jadwal" on public.attendance_schedules for insert to authenticated
  with check (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and host_id is not null)
  );
create policy "mengubah jadwal" on public.attendance_schedules for update to authenticated
  using (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and host_id is not null)
  );
create policy "menghapus jadwal" on public.attendance_schedules for delete to authenticated
  using (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and host_id is not null)
  );
