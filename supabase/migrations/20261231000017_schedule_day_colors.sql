-- Warna kepala kolom hari di jadwal, dipilih sendiri per tanggal. Tidak ada baris berarti abu-abu.
create table public.schedule_day_colors (
  agency_id uuid not null references public.agencies (id),
  work_date date not null,
  color text not null check (color in ('HITAM', 'MERAH', 'ORANYE', 'KUNING', 'HIJAU', 'BIRU', 'UNGU')),
  primary key (agency_id, work_date)
);
create trigger write_audit after insert or update or delete on public.schedule_day_colors
  for each row execute function private.write_audit();

-- p_color null mengembalikan warnanya ke abu-abu.
create function public.save_schedule_day_colors(p_agency_id uuid, p_dates date[], p_color text) returns void
language plpgsql set search_path = '' as $$
begin
  if p_color is null then
    delete from public.schedule_day_colors where agency_id = p_agency_id and work_date = any (p_dates);
  else
    insert into public.schedule_day_colors (agency_id, work_date, color)
    select p_agency_id, d, p_color from unnest(p_dates) as d
    on conflict (agency_id, work_date) do update set color = excluded.color;
  end if;
end $$;

alter table public.schedule_day_colors enable row level security;
revoke all on public.schedule_day_colors from anon, authenticated;
revoke all on function public.save_schedule_day_colors(uuid, date[], text) from public, anon, authenticated;
grant execute on function public.save_schedule_day_colors(uuid, date[], text) to authenticated;
grant select, insert, update, delete on public.schedule_day_colors to service_role;
grant select, delete on public.schedule_day_colors to authenticated;
grant insert (agency_id, work_date, color), update (color) on public.schedule_day_colors to authenticated;

create policy "anggota membaca warna hari" on public.schedule_day_colors for select to authenticated
  using (agency_id in (select private.my_agencies()));
create policy "anggota menambah warna hari" on public.schedule_day_colors for insert to authenticated
  with check (agency_id in (select private.my_agencies()));
create policy "anggota mengubah warna hari" on public.schedule_day_colors for update to authenticated
  using (agency_id in (select private.my_agencies()));
create policy "anggota menghapus warna hari" on public.schedule_day_colors for delete to authenticated
  using (agency_id in (select private.my_agencies()));
