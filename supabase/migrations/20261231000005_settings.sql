-- Kurs dan saldo awal: tambah atau ganti dalam satu langkah.
-- Security invoker: hanya owner yang lolos RLS exchange_rates dan monthly_closings.

create function public.set_exchange_rate(p_agency_id uuid, p_month date, p_rate numeric) returns void
language sql security invoker set search_path = '' as $$
  insert into public.exchange_rates (agency_id, month, usd_rate) values (p_agency_id, p_month, p_rate)
  on conflict (agency_id, month) do update set usd_rate = excluded.usd_rate
$$;

-- Saldo awal hanya satu. Kalau bulannya dipindah, saldo di bulan lama dikosongkan.
create function public.set_opening_balance(p_agency_id uuid, p_month date, p_amount bigint) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.monthly_closings set opening_balance = null
  where agency_id = p_agency_id and month <> p_month and opening_balance is not null;

  insert into public.monthly_closings (agency_id, month, opening_balance) values (p_agency_id, p_month, p_amount)
  on conflict (agency_id, month) do update set opening_balance = excluded.opening_balance;
end $$;

revoke all on function public.set_exchange_rate(uuid, date, numeric) from public, anon;
revoke all on function public.set_opening_balance(uuid, date, bigint) from public, anon;
grant execute on function public.set_exchange_rate(uuid, date, numeric) to authenticated;
grant execute on function public.set_opening_balance(uuid, date, bigint) to authenticated;
