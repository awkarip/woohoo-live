-- Divisi karyawan, untuk mengelompokkan jadwal dan absensi. Host tidak ada di tabel ini, jadi divisinya tidak perlu disimpan.
-- Kosong hanya untuk karyawan yang ditambahkan sebelum kolom ini ada.
alter table public.staff add column division text check (division in ('MANAGER', 'TALENT MANAGER', 'TIM PRODUKSI'));
grant insert (division), update (division) on public.staff to authenticated;
