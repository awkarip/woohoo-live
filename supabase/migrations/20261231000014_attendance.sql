-- Absensi dari mesin Fingerspot.
-- Yang disimpan hanya nomor user (PIN) dan jam scan. Data wajah, sidik jari, dan foto tidak pernah diambil.

create table public.attendance_devices (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  name text not null check (btrim(name) <> ''),
  cloud_id text not null check (cloud_id ~ '^[0-9A-Za-z_-]{3,64}$'),
  -- Bagian rahasia dari alamat webhook, karena Fingerspot tidak menandatangani kirimannya.
  webhook_key text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
    check (webhook_key ~ '^[0-9a-f]{64}$'),
  status text not null default 'AKTIF' check (status in ('AKTIF', 'NONAKTIF')),
  last_seen_at timestamptz,
  unique (agency_id, id),
  unique (agency_id, code),
  unique (agency_id, cloud_id),
  unique (webhook_key)
);
create trigger assign_code before insert on public.attendance_devices
  for each row execute function private.assign_code('M', '2');
create trigger keep_identity before update on public.attendance_devices
  for each row execute function private.keep_identity();
-- last_seen_at berubah setiap ada scan, jadi tidak ikut dicatat.
create trigger write_audit after insert or delete or update of name, cloud_id, webhook_key, status on public.attendance_devices
  for each row execute function private.write_audit();

-- Pemilik tiap PIN. Satu orang satu PIN, berlaku di semua mesin agensi.
create table public.attendance_pins (
  agency_id uuid not null references public.agencies (id),
  pin text not null check (pin ~ '^[0-9A-Za-z]{1,32}$'),
  host_id uuid,
  staff_id uuid,
  -- Dipakai kalau jadwal hari itu belum ada di Input Live.
  schedule_min smallint check (schedule_min between 0 and 1439),
  primary key (agency_id, pin),
  unique (agency_id, host_id),
  unique (agency_id, staff_id),
  check (num_nonnulls(host_id, staff_id) = 1),
  foreign key (agency_id, host_id) references public.hosts (agency_id, id),
  foreign key (agency_id, staff_id) references public.staff (agency_id, id)
);
create trigger write_audit after insert or update or delete on public.attendance_pins
  for each row execute function private.write_audit();

-- Jam scan memakai jam mesin (WIB) dan dibulatkan ke menit: webhook mengirim menit, API mengirim detik.
create table public.attendance_scans (
  agency_id uuid not null references public.agencies (id),
  pin text not null check (pin ~ '^[0-9A-Za-z]{1,32}$'),
  scanned_at timestamp not null check (scanned_at = date_trunc('minute', scanned_at)),
  source text not null check (source in ('webhook', 'api', 'import')),
  added_by uuid default auth.uid(),
  primary key (agency_id, pin, scanned_at)
);
create index attendance_scans_time_idx on public.attendance_scans (agency_id, scanned_at);

-- Menggantikan jam dari mesin. Scan aslinya tidak pernah diubah.
create table public.attendance_corrections (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  host_id uuid,
  staff_id uuid,
  work_date date not null,
  in_min smallint not null check (in_min between 0 and 1439),
  out_min smallint check (out_min between 0 and 1439 and out_min <> in_min),
  reason text not null check (btrim(reason) <> ''),
  unique (agency_id, host_id, work_date),
  unique (agency_id, staff_id, work_date),
  check (num_nonnulls(host_id, staff_id) = 1),
  foreign key (agency_id, host_id) references public.hosts (agency_id, id),
  foreign key (agency_id, staff_id) references public.staff (agency_id, id)
);
create trigger guard_closed_month before insert or update or delete on public.attendance_corrections
  for each row execute function private.guard_closed_month('work_date');
create trigger write_audit after insert or update or delete on public.attendance_corrections
  for each row execute function private.write_audit();

-- Orang yang kosong berarti PIN dilepas.
create function public.save_attendance_pin(p_agency_id uuid, p_pin text, p_host_id uuid, p_staff_id uuid, p_schedule_min smallint)
returns void language plpgsql set search_path = '' as $$
begin
  if num_nonnulls(p_host_id, p_staff_id) = 0 then
    delete from public.attendance_pins where agency_id = p_agency_id and pin = p_pin;
    return;
  end if;
  if exists (select 1 from public.attendance_pins
             where agency_id = p_agency_id and pin <> p_pin and (host_id = p_host_id or staff_id = p_staff_id)) then
    raise exception 'Orang ini sudah punya PIN lain. Lepas dulu PIN lamanya.';
  end if;
  insert into public.attendance_pins (agency_id, pin, host_id, staff_id, schedule_min)
  values (p_agency_id, p_pin, p_host_id, p_staff_id, p_schedule_min)
  on conflict (agency_id, pin) do update
    set host_id = excluded.host_id, staff_id = excluded.staff_id, schedule_min = excluded.schedule_min;
end $$;

-- Jam masuk yang kosong berarti koreksi dihapus dan jam mesin dipakai lagi.
create function public.save_attendance_correction(
  p_agency_id uuid, p_host_id uuid, p_staff_id uuid, p_date date, p_in_min smallint, p_out_min smallint, p_reason text
) returns void language plpgsql set search_path = '' as $$
begin
  if p_in_min is null then
    delete from public.attendance_corrections
    where agency_id = p_agency_id and work_date = p_date and (host_id = p_host_id or staff_id = p_staff_id);
    return;
  end if;
  update public.attendance_corrections set in_min = p_in_min, out_min = p_out_min, reason = p_reason
  where agency_id = p_agency_id and work_date = p_date and (host_id = p_host_id or staff_id = p_staff_id);
  if not found then
    insert into public.attendance_corrections (agency_id, host_id, staff_id, work_date, in_min, out_min, reason)
    values (p_agency_id, p_host_id, p_staff_id, p_date, p_in_min, p_out_min, p_reason);
  end if;
end $$;

-- Dipanggil webhook tanpa login. Security definer: anon tidak punya akses ke tabel mana pun,
-- jadi pemeriksaannya ada di sini, yaitu kunci rahasia dan Cloud ID mesin yang aktif.
-- Hasilnya jumlah scan baru, atau null kalau mesinnya tidak dikenal.
create function public.receive_attendance_scans(p_key text, p_cloud_id text, p_scans jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  target_agency uuid;
  local_now timestamp := now() at time zone 'Asia/Jakarta';
  added integer;
begin
  update public.attendance_devices d set last_seen_at = now()
  from public.agencies a
  where d.webhook_key = p_key and d.cloud_id = p_cloud_id and d.status = 'AKTIF'
    and a.id = d.agency_id and a.status = 'active'
  returning d.agency_id into target_agency;
  if target_agency is null then
    return null;
  end if;
  insert into public.attendance_scans (agency_id, pin, scanned_at, source)
  select target_agency, s.pin, date_trunc('minute', s.at), 'webhook'
  from jsonb_to_recordset(p_scans) as s(pin text, at timestamp)
  -- Jam mesin yang kacau tidak boleh mengisi bulan lain.
  where s.pin ~ '^[0-9A-Za-z]{1,32}$' and s.at between local_now - interval '62 days' and local_now + interval '1 day'
  on conflict do nothing;
  get diagnostics added = row_count;
  return added;
end $$;

-- Hak akses --------------------------------------------------------------------

alter table public.attendance_devices enable row level security;
alter table public.attendance_pins enable row level security;
alter table public.attendance_scans enable row level security;
alter table public.attendance_corrections enable row level security;

revoke all on public.attendance_devices, public.attendance_pins, public.attendance_scans, public.attendance_corrections from anon, authenticated;
revoke all on function
  public.save_attendance_pin(uuid, text, uuid, uuid, smallint),
  public.save_attendance_correction(uuid, uuid, uuid, date, smallint, smallint, text),
  public.receive_attendance_scans(text, text, jsonb)
from public, anon, authenticated;
grant execute on function
  public.save_attendance_pin(uuid, text, uuid, uuid, smallint),
  public.save_attendance_correction(uuid, uuid, uuid, date, smallint, smallint, text)
to authenticated;
grant execute on function public.receive_attendance_scans(text, text, jsonb) to anon;

grant select, insert, update, delete
  on public.attendance_devices, public.attendance_pins, public.attendance_scans, public.attendance_corrections to service_role;
grant select on public.attendance_devices, public.attendance_pins, public.attendance_scans, public.attendance_corrections to authenticated;
grant insert (agency_id, name, cloud_id, status), update (name, cloud_id, status, webhook_key) on public.attendance_devices to authenticated;
grant insert (agency_id, pin, host_id, staff_id, schedule_min), update (host_id, staff_id, schedule_min), delete on public.attendance_pins to authenticated;
grant insert (agency_id, pin, scanned_at, source) on public.attendance_scans to authenticated;
grant insert (agency_id, host_id, staff_id, work_date, in_min, out_min, reason), update (in_min, out_min, reason), delete
  on public.attendance_corrections to authenticated;

create policy "owner membaca mesin" on public.attendance_devices for select to authenticated
  using (agency_id in (select private.my_owned_agencies()));
create policy "owner menambah mesin" on public.attendance_devices for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah mesin" on public.attendance_devices for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));

-- Officer hanya melihat absensi host, karena daftar karyawan tertutup untuknya.
create policy "membaca pin" on public.attendance_pins for select to authenticated
  using (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and host_id is not null)
  );
create policy "owner menambah pin" on public.attendance_pins for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah pin" on public.attendance_pins for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner melepas pin" on public.attendance_pins for delete to authenticated
  using (agency_id in (select private.my_owned_agencies()));

-- attendance_pins di dalam policy ikut disaring RLS, jadi officer hanya mendapat PIN host.
create policy "membaca scan" on public.attendance_scans for select to authenticated
  using (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and (agency_id, pin) in (select p.agency_id, p.pin from public.attendance_pins p))
  );
create policy "owner memasukkan scan" on public.attendance_scans for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()) and source in ('api', 'import'));

create policy "membaca koreksi" on public.attendance_corrections for select to authenticated
  using (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and host_id is not null)
  );
create policy "menambah koreksi" on public.attendance_corrections for insert to authenticated
  with check (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and host_id is not null)
  );
create policy "mengubah koreksi" on public.attendance_corrections for update to authenticated
  using (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and host_id is not null)
  );
create policy "menghapus koreksi" on public.attendance_corrections for delete to authenticated
  using (
    agency_id in (select private.my_owned_agencies())
    or (agency_id in (select private.my_agencies()) and host_id is not null)
  );
