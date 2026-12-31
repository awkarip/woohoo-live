-- Tabel inti. Semua data dipisah per agensi lewat agency_id.
-- Relasi memakai pasangan (agency_id, id) supaya data tidak bisa menunjuk ke agensi lain.

create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  logo_url text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now()
);

-- Satu pengguna baru boleh ikut satu agensi. Longgarkan kalau halaman pindah agensi dibuat.
create table public.members (
  user_id uuid primary key references auth.users (id),
  agency_id uuid not null references public.agencies (id),
  name text not null check (btrim(name) <> ''),
  role text not null check (role in ('owner', 'officer')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now()
);
create index members_agency_idx on public.members (agency_id);

create table public.hosts (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  name text not null check (btrim(name) <> ''),
  type text not null default 'BELUM DIISI' check (type in ('KONTRAK', 'PROBATION', 'TRAINING', 'BELUM DIISI')),
  status text not null default 'AKTIF' check (status in ('AKTIF', 'NONAKTIF', 'PERLU KONFIRMASI')),
  note text not null default '',
  source_row integer,
  unique (agency_id, id),
  unique (agency_id, code)
);
create unique index hosts_name_unique on public.hosts (agency_id, lower(name));

create table public.tiktok_accounts (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  username text not null check (username <> '' and username = lower(btrim(username))),
  status text not null default 'AKTIF' check (status in ('AKTIF', 'NONAKTIF', 'PERLU KONFIRMASI')),
  note text not null default '',
  source_row integer,
  unique (agency_id, id),
  unique (agency_id, code),
  unique (agency_id, username)
);

-- Satu host hanya punya satu sesi per tanggal. Jam disimpan sebagai menit sejak 00:00.
-- Status boleh kosong karena data lama memang ada yang belum diisi.
create table public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  session_date date not null,
  host_id uuid not null,
  status text check (status in ('HADIR', 'SAKIT', 'IZIN', 'LIBUR', 'TANPA KETERANGAN', 'RESIGN')),
  schedule_min smallint check (schedule_min between 0 and 1439),
  check_in_min smallint check (check_in_min between 0 and 1439),
  note text not null default '',
  needs_review boolean not null default false,
  original_account text,
  source_row integer,
  unique (agency_id, id),
  unique (agency_id, code),
  unique (agency_id, host_id, session_date),
  foreign key (agency_id, host_id) references public.hosts (agency_id, id)
);
create index live_sessions_date_idx on public.live_sessions (agency_id, session_date);

-- Hasil per akun. Satu sesi punya paling banyak dua akun yang berbeda.
create table public.live_session_accounts (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  session_id uuid not null,
  slot smallint not null check (slot in (1, 2)),
  account_id uuid,
  duration_min integer check (duration_min between 0 and 1440),
  coins bigint not null default 0 check (coins between 0 and 100000000),
  usd numeric(12, 2) not null default 0 check (usd between 0 and 1000000),
  violation text not null default '',
  unique (session_id, slot),
  unique (session_id, account_id),
  foreign key (agency_id, session_id) references public.live_sessions (agency_id, id) on delete cascade,
  foreign key (agency_id, account_id) references public.tiktok_accounts (agency_id, id)
);
create index live_session_accounts_session_idx on public.live_session_accounts (agency_id, session_id);
create index live_session_accounts_account_idx on public.live_session_accounts (agency_id, account_id);

create table public.cash_categories (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  name text not null check (btrim(name) <> ''),
  type text not null check (type in ('income', 'expense')),
  group_name text not null default '',
  is_sensitive boolean not null default false,
  unique (agency_id, id),
  unique (agency_id, name)
);

-- Tipe disimpan di transaksi, karena data lama bisa berbeda dari tipe kategorinya.
create table public.cash_transactions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id),
  code text not null default '',
  transaction_date date not null,
  description text not null,
  category_id uuid not null,
  type text not null check (type in ('income', 'expense')),
  qty numeric(12, 2) not null default 1 check (qty > 0),
  amount bigint not null check (amount between 0 and 1000000000000),
  note text not null default '',
  needs_review boolean not null default false,
  source_row integer,
  unique (agency_id, code),
  foreign key (agency_id, category_id) references public.cash_categories (agency_id, id)
);
create index cash_transactions_date_idx on public.cash_transactions (agency_id, transaction_date);
create index cash_transactions_category_idx on public.cash_transactions (agency_id, category_id);

create table public.exchange_rates (
  agency_id uuid not null references public.agencies (id),
  month date not null check (extract(day from month) = 1),
  usd_rate numeric(12, 2) not null check (usd_rate > 0),
  primary key (agency_id, month)
);

-- Dipisah dari kurs, karena officer boleh melihat kurs tapi tidak boleh melihat saldo.
create table public.monthly_closings (
  agency_id uuid not null references public.agencies (id),
  month date not null check (extract(day from month) = 1),
  opening_balance bigint,
  closed_at timestamptz,
  primary key (agency_id, month)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  agency_id uuid not null references public.agencies (id),
  actor_id uuid,
  created_at timestamptz not null default now(),
  table_name text not null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  before_data jsonb,
  after_data jsonb
);
create index audit_logs_agency_idx on public.audit_logs (agency_id, created_at desc);
