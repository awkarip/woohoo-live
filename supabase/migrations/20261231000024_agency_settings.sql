-- Profil agensi dan pilihan jam masuk. Namanya tetap di agencies.
create table public.agency_settings (
  agency_id uuid primary key references public.agencies (id),
  address text not null default '' check (length(address) <= 300),
  -- Nama di "Disetujui oleh" pada slip. Kosong berarti memakai nama agensi.
  approver text not null default '' check (length(approver) <= 60),
  -- [{"name": "Pagi", "start_min": 540}]
  shifts jsonb not null default '[]' check (jsonb_typeof(shifts) = 'array' and jsonb_array_length(shifts) <= 8)
);
create trigger write_audit after insert or update or delete on public.agency_settings
  for each row execute function private.write_audit();

-- agencies tidak punya agency_id, jadi tidak bisa memakai write_audit().
-- Security definer: pengguna tidak boleh menulis log sendiri.
create function private.write_agency_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs (agency_id, actor_id, table_name, action, before_data, after_data)
  values (new.id, (select auth.uid()), 'agencies', 'UPDATE', to_jsonb(old), to_jsonb(new));
  return null;
end $$;
revoke all on function private.write_agency_audit() from public;
create trigger write_audit after update on public.agencies
  for each row when (old.* is distinct from new.*) execute function private.write_agency_audit();

-- Security invoker: hanya owner yang lolos RLS.
create function public.save_agency_profile(p_agency_id uuid, p_name text, p_address text, p_approver text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.agency_settings (agency_id, address, approver) values (p_agency_id, p_address, p_approver)
  on conflict (agency_id) do update set address = excluded.address, approver = excluded.approver;
  update public.agencies set name = p_name where id = p_agency_id;
end $$;

create function public.save_agency_shifts(p_agency_id uuid, p_shifts jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.agency_settings (agency_id, shifts) values (p_agency_id, p_shifts)
  on conflict (agency_id) do update set shifts = excluded.shifts
$$;

alter table public.agency_settings enable row level security;
revoke all on public.agency_settings from anon, authenticated;
revoke all on function public.save_agency_profile(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.save_agency_shifts(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_agency_profile(uuid, text, text, text) to authenticated;
grant execute on function public.save_agency_shifts(uuid, jsonb) to authenticated;
grant select, insert, update, delete on public.agency_settings to service_role;
grant select on public.agency_settings to authenticated;
grant insert (agency_id, address, approver, shifts), update (address, approver, shifts) on public.agency_settings to authenticated;
grant update (name) on public.agencies to authenticated;

create policy "anggota membaca profil" on public.agency_settings for select to authenticated
  using (agency_id in (select private.my_agencies()));
create policy "owner mengisi profil" on public.agency_settings for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah profil" on public.agency_settings for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengganti nama agensi" on public.agencies for update to authenticated
  using (id in (select private.my_owned_agencies()))
  with check (id in (select private.my_owned_agencies()));
