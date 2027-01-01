-- Uang dari TikTok punya tiga jenis: gift dan sosbuzz ditarik per akun, komisi agensi cair sekaligus.
-- payout_gross adalah angka sebelum ditarik. Selisihnya dengan uang yang diterima adalah potongan.

alter table public.cash_transactions
  add column payout_kind text check (payout_kind in ('gift', 'sosbuzz', 'commission')),
  add column payout_gross bigint check (payout_gross between 1 and 1000000000000);

-- Mengisi jenis tidak mengubah uangnya, jadi boleh juga untuk bulan yang sudah ditutup.
alter table public.cash_transactions disable trigger user;
update public.cash_transactions
  set payout_kind = case when payout_commission then 'commission' else 'gift' end
  where payout_month is not null;
alter table public.cash_transactions enable trigger user;

drop function public.payout_totals(uuid, date, date);
-- Ikut menghapus dua pemeriksaan lama yang memakainya. Penggantinya ada di bawah.
alter table public.cash_transactions drop column payout_commission;
alter table public.cash_transactions
  add constraint payout_kind_needs_month check ((payout_kind is null) = (payout_month is null)),
  add constraint payout_account_needs_kind check (payout_account_id is null or coalesce(payout_kind in ('gift', 'sosbuzz'), false)),
  add constraint payout_gross_covers_amount check (payout_gross is null or (payout_kind is not null and payout_gross >= qty * amount));

grant insert (payout_kind, payout_gross), update (payout_kind, payout_gross) on public.cash_transactions to authenticated;

-- Pembandingnya USD hasil gift, jadi sosbuzz dan komisi tidak ikut.
create function public.payout_totals(p_agency_id uuid, p_from date, p_to date)
returns table (month date, live_usd numeric, paid_usd numeric, paid_amount numeric, paid_gross numeric)
language sql stable security invoker set search_path = '' as $$
  with live as (
    select date_trunc('month', s.session_date)::date as month, sum(a.usd) as usd
    from public.live_sessions s
    join public.live_session_accounts a on a.session_id = s.id
    where s.agency_id = p_agency_id and s.session_date >= p_from and s.session_date < p_to + interval '1 month'
    group by 1
  ), paid as (
    select t.payout_month as month, sum(t.payout_usd) as usd, sum(t.qty * t.amount) as amount,
      sum(coalesce(t.payout_gross, t.qty * t.amount)) as gross
    from public.cash_transactions t
    where t.agency_id = p_agency_id and t.payout_month between p_from and p_to and t.payout_kind = 'gift'
    group by 1
  )
  select coalesce(l.month, p.month), coalesce(l.usd, 0), coalesce(p.usd, 0), coalesce(p.amount, 0), coalesce(p.gross, 0)
  from live l full join paid p on p.month = l.month
$$;
revoke all on function public.payout_totals(uuid, date, date) from public, anon, authenticated;
grant execute on function public.payout_totals(uuid, date, date) to authenticated;
