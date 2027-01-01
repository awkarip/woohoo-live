-- Uang dari TikTok ada dua macam. Hasil gift ditarik per akun, sedangkan komisi agensi dibayar
-- sekaligus untuk semua host di Backstage. Keduanya kas masuk biasa dengan payout_month.
-- Pencairan lama dianggap gift tanpa akun.

alter table public.cash_transactions
  add column payout_commission boolean not null default false,
  add column payout_account_id uuid,
  add check (not payout_commission or payout_month is not null),
  add check (payout_account_id is null or (payout_month is not null and not payout_commission)),
  add foreign key (agency_id, payout_account_id) references public.tiktok_accounts (agency_id, id);
create index cash_transactions_payout_account_idx on public.cash_transactions (agency_id, payout_account_id)
  where payout_account_id is not null;

grant insert (payout_commission, payout_account_id), update (payout_commission, payout_account_id)
  on public.cash_transactions to authenticated;

-- Sama seperti sebelumnya, tapi komisi tidak ikut, karena pembandingnya hanya USD hasil gift.
create or replace function public.payout_totals(p_agency_id uuid, p_from date, p_to date)
returns table (month date, live_usd numeric, paid_usd numeric, paid_amount numeric)
language sql stable security invoker set search_path = '' as $$
  with live as (
    select date_trunc('month', s.session_date)::date as month, sum(a.usd) as usd
    from public.live_sessions s
    join public.live_session_accounts a on a.session_id = s.id
    where s.agency_id = p_agency_id and s.session_date >= p_from and s.session_date < p_to + interval '1 month'
    group by 1
  ), paid as (
    select t.payout_month as month, sum(t.payout_usd) as usd, sum(t.qty * t.amount) as amount
    from public.cash_transactions t
    where t.agency_id = p_agency_id and t.payout_month between p_from and p_to and not t.payout_commission
    group by 1
  )
  select coalesce(l.month, p.month), coalesce(l.usd, 0), coalesce(p.usd, 0), coalesce(p.amount, 0)
  from live l full join paid p on p.month = l.month
$$;
