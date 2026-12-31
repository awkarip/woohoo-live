# Runbook

Langkah kerja untuk database dan login. Jangan menulis kunci, password, atau data asli di file ini.

## 1. Menyiapkan proyek Supabase uji coba

1. Buat proyek baru di [supabase.com](https://supabase.com), beri nama yang jelas, misalnya `woohoo-uji`. Pilih region Singapore.
2. Di **Authentication > Sign In / Providers**, matikan **Allow new users to sign up**.
3. Salin `.env.example` menjadi `.env.local`. Isi tiga kunci dari **Project Settings > API Keys**.
4. Jalankan migration dari folder proyek:

   ```bash
   npx supabase login
   npx supabase link --project-ref KODE_PROYEK
   npx supabase db push
   ```

   `KODE_PROYEK` adalah bagian awal alamat proyek: `https://KODE_PROYEK.supabase.co`.
5. Isi dua agensi palsu dan empat pengguna:

   ```bash
   npm run db:seed
   ```

   Email dan password-nya ada di `.demo-users.local.json`. File itu tidak ikut masuk Git. Script ini menolak database yang sudah berisi agensi.
6. Jalankan `npm run dev`, lalu masuk memakai salah satu pengguna itu.

## 2. Cek setelah migration dijalankan

Tes otomatis memakai PostgreSQL di dalam Node, bukan proyek Supabase yang asli. Jadi cek ini juga di proyek uji coba:

- Buka **Advisors > Security Advisor**. Tidak boleh ada tabel tanpa RLS.
- Masuk sebagai officer. Halaman Kas tidak boleh menampilkan gaji, dan Beranda tidak boleh menampilkan saldo.
- Masuk sebagai owner Agensi Contoh B. Halaman Host & Akun hanya boleh berisi 4 host.

## 3. Menambah agensi dan pengguna asli

Halaman undangan belum ada. Untuk sementara developer melakukannya lewat dashboard:

1. Di **Authentication > Users**, pilih **Add user**. Salin UID-nya.
2. Di **SQL Editor**, ganti isi yang berhuruf besar, lalu jalankan:

   ```sql
   with agensi as (
     insert into public.agencies (name) values ('NAMA AGENSI') returning id
   )
   insert into public.members (user_id, agency_id, name, role)
   select 'UID_PENGGUNA', id, 'NAMA OWNER', 'owner' from agensi;
   ```

3. Untuk officer di agensi yang sudah ada:

   ```sql
   insert into public.members (user_id, agency_id, name, role)
   select 'UID_PENGGUNA', id, 'NAMA OFFICER', 'officer' from public.agencies where name = 'NAMA AGENSI';
   ```

4. Halaman kategori kas belum ada, jadi isi kategori agensi baru lewat **SQL Editor** juga. Kategori gaji wajib `true` di kolom terakhir, supaya tidak terlihat officer:

   ```sql
   insert into public.cash_categories (agency_id, name, type, is_sensitive)
   select a.id, k.name, k.type, k.is_sensitive
   from public.agencies a,
     (values ('Pendapatan Koin', 'income', false), ('Biaya Operasional', 'expense', false), ('Biaya Gaji Host', 'expense', true))
       as k(name, type, is_sensitive)
   where a.name = 'NAMA AGENSI';
   ```

5. Owner mengisi kurs dan saldo awal di halaman Pengaturan.

**Mencabut akses**: ubah `status` di tabel `members` menjadi `inactive`. Akses data langsung tertutup, tanpa menunggu pengguna keluar.

## 4. Impor data asli

Kerjakan setelah bagian 1 sampai 3 selesai, dan cek di bagian 2 lulus.

1. Unduh WOOHOO MASTER terbaru sebagai `.xlsx`. Simpan **di luar** folder proyek.
2. Uji di memori dulu, seperti di [README.md](../README.md) bagian Impor Data.
3. Agensi tujuan harus sudah ada, dan sebaiknya masih kosong. Kategori, kurs, dan saldo awal ikut diimpor, jadi langkah 4 dan 5 di bagian 3 dilewati.
4. Backup database, lalu jalankan dengan `--write`.
5. Hasilnya harus `HASIL: semua cocok`. Kalau impornya gagal di tengah, tidak ada yang masuk.
6. Kalau semua data masuk tapi laporannya `GAGAL`, jangan dipakai dulu. Cari kode yang disebut di laporan.

Baris yang ditandai `needs_review` tidak diubah. Lengkapi lewat Beranda atau Input Live setelah Woohoo menjawab tab Pertanyaan.

## 5. Mengubah skema

- Buat file baru di `supabase/migrations/`. Jangan mengedit file yang sudah dijalankan di Supabase.
- Tabel baru wajib punya `agency_id`, RLS, GRANT per kolom, dan trigger `write_audit`. Tambahkan juga ke daftar `TABLES` di `supabase/tests/access.test.ts`. Tesnya gagal kalau ada tabel yang belum terdaftar.
- Jalankan `npm run test:rls` sebelum `npx supabase db push`.

## 6. Masalah yang sering muncul

| Gejala | Penyebab dan solusi |
| :--- | :--- |
| Muncul tulisan "Mode contoh" padahal sudah punya Supabase | `.env.local` kosong atau server belum dijalankan ulang |
| "Belum punya akses" setelah masuk | Pengguna belum ada di tabel `members`, atau dia atau agensinya nonaktif |
| "Bulan ... sudah tutup buku" | Owner harus mengosongkan `closed_at` bulan itu dulu |
| `permission denied` | Kolom atau perintah itu memang tidak diizinkan di `..._access.sql` |
