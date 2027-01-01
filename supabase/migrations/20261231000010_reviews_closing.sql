-- Tahap 7: verifikasi sesi dan tutup buku lewat aplikasi.

-- Verifikasi sesi --------------------------------------------------------------

-- Tidak ada baris berarti belum diperiksa. Dipisah dari live_sessions supaya officer yang boleh
-- mengubah sesi tidak ikut bisa menyetujuinya, dan data lama yang tidak lengkap tetap bisa ditolak.
create table public.session_reviews (
  agency_id uuid not null references public.agencies (id),
  session_id uuid not null,
  result text not null check (result in ('approved', 'rejected')),
  note text not null default '',
  primary key (agency_id, session_id),
  foreign key (agency_id, session_id) references public.live_sessions (agency_id, id) on delete cascade
);

create trigger write_audit after insert or update or delete on public.session_reviews
  for each row execute function private.write_audit();
create trigger guard_closed_month before insert or update or delete on public.session_reviews
  for each row execute function private.guard_closed_session();

-- Sesi yang berubah harus diperiksa lagi.
-- Security definer: officer tidak punya izin menghapus hasil pemeriksaan secara langsung.
create function private.reset_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'live_sessions' then
    if (old.session_date, old.host_id, old.status, old.schedule_min, old.check_in_min, old.note)
       is distinct from (new.session_date, new.host_id, new.status, new.schedule_min, new.check_in_min, new.note) then
      delete from public.session_reviews where session_id = new.id;
    end if;
    return null;
  end if;
  delete from public.session_reviews where session_id in (
    case when tg_op <> 'INSERT' then old.session_id end,
    case when tg_op <> 'DELETE' then new.session_id end
  );
  return null;
end $$;
create trigger reset_review after update on public.live_sessions
  for each row execute function private.reset_review();
create trigger reset_review after insert or update or delete on public.live_session_accounts
  for each row execute function private.reset_review();

create function public.review_sessions(p_agency_id uuid, p_session_ids uuid[], p_result text, p_note text) returns void
language sql security invoker set search_path = '' as $$
  insert into public.session_reviews (agency_id, session_id, result, note)
  select p_agency_id, id, p_result, p_note from unnest(p_session_ids) as id
  on conflict (agency_id, session_id) do update set result = excluded.result, note = excluded.note
$$;

-- Tutup buku -------------------------------------------------------------------

-- Angka saat bulan ditutup, untuk ketahuan kalau ada yang berubah sesudahnya.
alter table public.monthly_closings
  add column closing_balance numeric,
  add column net_profit numeric;

-- Berurutan: bulan yang belum ditutup di belakangnya masih bisa mengubah saldo awal bulan ini.
create function public.close_month(p_agency_id uuid, p_month date) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  next_month date := (p_month + interval '1 month')::date;
  open_month date;
begin
  if next_month > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Bulan % belum selesai.', to_char(p_month, 'MM/YYYY');
  end if;
  if public.opening_balance_for(p_agency_id, p_month) is null then
    raise exception 'Saldo awal untuk bulan ini belum ada. Isi dulu di Pengaturan.';
  end if;
  if exists (
    select 1 from public.monthly_closings where agency_id = p_agency_id and month = p_month and closed_at is not null
  ) then
    raise exception 'Bulan % sudah tutup buku.', to_char(p_month, 'MM/YYYY');
  end if;

  select m::date into open_month
  from generate_series(
    (select min(month) from public.monthly_closings where agency_id = p_agency_id and opening_balance is not null)::timestamp,
    p_month - interval '1 month', interval '1 month'
  ) as m
  where not exists (
    select 1 from public.monthly_closings c where c.agency_id = p_agency_id and c.month = m::date and c.closed_at is not null
  )
  order by m limit 1;
  if found then
    raise exception 'Tutup dulu bulan %.', to_char(open_month, 'MM/YYYY');
  end if;

  insert into public.monthly_closings as c (agency_id, month, closed_at, closing_balance, net_profit)
  values (
    p_agency_id, p_month, now(), public.opening_balance_for(p_agency_id, next_month),
    -- Rumusnya sama dengan src/domain/profit-loss.ts.
    (select coalesce(sum(case when t.type = 'income' then t.qty * t.amount else -t.qty * t.amount end), 0)
     from public.cash_transactions t
     join public.cash_categories k on k.id = t.category_id and k.in_profit_loss
     where t.agency_id = p_agency_id and t.transaction_date >= p_month and t.transaction_date < next_month)
  )
  on conflict (agency_id, month) do update set
    closed_at = excluded.closed_at, closing_balance = excluded.closing_balance, net_profit = excluded.net_profit;
end $$;

create function public.reopen_month(p_agency_id uuid, p_month date) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if exists (
    select 1 from public.monthly_closings where agency_id = p_agency_id and month > p_month and closed_at is not null
  ) then
    raise exception 'Buka dulu bulan sesudahnya.';
  end if;
  update public.monthly_closings set closed_at = null, closing_balance = null, net_profit = null
  where agency_id = p_agency_id and month = p_month and closed_at is not null;
  if not found then
    raise exception 'Bulan % belum tutup buku.', to_char(p_month, 'MM/YYYY');
  end if;
end $$;

-- Security definer: officer perlu tahu bulannya terkunci, tapi tidak boleh membaca monthly_closings.
create function public.month_is_closed(p_agency_id uuid, p_month date) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_agency_id in (select private.my_agencies()) and exists (
    select 1 from public.monthly_closings where agency_id = p_agency_id and month = p_month and closed_at is not null
  )
$$;

-- Hak akses --------------------------------------------------------------------

revoke all on public.session_reviews from anon, authenticated;
revoke all on function
  private.reset_review(), public.review_sessions(uuid, uuid[], text, text), public.close_month(uuid, date),
  public.reopen_month(uuid, date), public.month_is_closed(uuid, date)
from public, anon, authenticated;
grant execute on function
  public.review_sessions(uuid, uuid[], text, text), public.close_month(uuid, date),
  public.reopen_month(uuid, date), public.month_is_closed(uuid, date)
to authenticated;

grant select, insert, update, delete on public.session_reviews to service_role;
grant select on public.session_reviews to authenticated;
grant insert (agency_id, session_id, result, note), update (result, note) on public.session_reviews to authenticated;
grant insert (closing_balance, net_profit), update (closing_balance, net_profit) on public.monthly_closings to authenticated;

alter table public.session_reviews enable row level security;
create policy "anggota membaca hasil pemeriksaan" on public.session_reviews for select to authenticated
  using (agency_id in (select private.my_agencies()));
create policy "owner memeriksa sesi" on public.session_reviews for insert to authenticated
  with check (agency_id in (select private.my_owned_agencies()));
create policy "owner mengubah hasil pemeriksaan" on public.session_reviews for update to authenticated
  using (agency_id in (select private.my_owned_agencies()))
  with check (agency_id in (select private.my_owned_agencies()));
