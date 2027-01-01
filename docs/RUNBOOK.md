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
5. Isi dua agensi palsu dan sepuluh pengguna:

   ```bash
   npm run db:seed
   ```

   Email dan password-nya ada di `.demo-users.local.json`. File itu tidak ikut masuk Git. Script ini menolak database yang sudah berisi agensi.
6. Jalankan `npm run dev`, lalu masuk memakai salah satu pengguna itu.

## 2. Cek setelah migration dijalankan

Tes otomatis memakai PostgreSQL di dalam Node, bukan proyek Supabase yang asli. Jadi cek ini juga di proyek uji coba:

- Buka **Advisors > Security Advisor**. Tidak boleh ada tabel tanpa RLS.
- Masuk sebagai manager. Halaman Kas tidak boleh menampilkan gaji, dan Beranda tidak boleh menampilkan saldo.
- Masuk sebagai talent manager. Menu Kas tidak boleh ada, dan `/cash` harus tidak ditemukan.
- Masuk sebagai tim produksi. Hanya Absensi yang terbuka, tanpa tombol simpan.
- Masuk sebagai host. Yang terbuka harus halaman laporan. Kirim satu laporan dengan 3 foto, lalu buka `/cash` dan `/sessions`: keduanya harus kembali ke halaman laporan.
- Masuk sebagai owner Agensi Contoh B. Halaman Host & Akun hanya boleh berisi 4 host.

## 3. Menambah agensi dan pengguna asli

Owner pertama dibuat developer lewat dashboard (langkah 1 dan 2). Setelah itu owner membuat akun lain sendiri di **Pengaturan > Akun & role**, asal `SUPABASE_SECRET_KEY` sudah diisi di server. Cara manual di bawah tetap bisa dipakai:

1. Di **Authentication > Users**, pilih **Add user**. Salin UID-nya.
2. Di **SQL Editor**, ganti isi yang berhuruf besar, lalu jalankan:

   ```sql
   with agensi as (
     insert into public.agencies (name) values ('NAMA AGENSI') returning id
   )
   insert into public.members (user_id, agency_id, name, role)
   select 'UID_PENGGUNA', id, 'NAMA OWNER', 'owner' from agensi;
   ```

3. Untuk anggota lain di agensi yang sudah ada. Rolenya `manager`, `talent_manager`, atau `production`:

   ```sql
   insert into public.members (user_id, agency_id, name, role)
   select 'UID_PENGGUNA', id, 'NAMA MANAGER', 'manager' from public.agencies where name = 'NAMA AGENSI';
   ```

4. Kategori bisa ditambah owner di halaman Pengaturan. Untuk mengisi kategori awal sekaligus, pakai **SQL Editor**. Kategori gaji wajib `true` di kolom terakhir, supaya tidak terlihat manager:

   ```sql
   insert into public.cash_categories (agency_id, name, type, is_sensitive)
   select a.id, k.name, k.type, k.is_sensitive
   from public.agencies a,
     (values ('Pendapatan Koin', 'income', false), ('Biaya Operasional', 'expense', false), ('Biaya Gaji Host', 'expense', true))
       as k(name, type, is_sensitive)
   where a.name = 'NAMA AGENSI';
   ```

5. Owner mengisi kurs, saldo awal, dan rekening di halaman Pengaturan. Rekening "Kas Utama" dibuat otomatis bersama agensinya. Aturan gaji diisi di halaman Gaji, dan aturan bonus host luar di tab Host luar. Kategori untuk bonus host luar dan bayaran sub agent juga wajib ditandai rahasia, sama seperti gaji.

6. Untuk login host, buat penggunanya seperti langkah 1, lalu sambungkan ke nama host yang sudah ada. **Jangan** dimasukkan ke `members`, karena anggota bisa membaca data agensi:

   ```sql
   insert into public.host_logins (user_id, agency_id, host_id)
   select 'UID_PENGGUNA', h.agency_id, h.id
   from public.hosts h join public.agencies a on a.id = h.agency_id
   where a.name = 'NAMA AGENSI' and h.name = 'NAMA HOST';
   ```

   Host yang dijadikan `NONAKTIF` di halaman Host & Akun langsung kehilangan akses.

**Mencabut akses**: pilih **Ubah > Nonaktif** di Pengaturan > Akun & role, atau ubah `status` di tabel `members` menjadi `inactive`. Akses data langsung tertutup, tanpa menunggu pengguna keluar.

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
| "Bulan ... sudah tutup buku" | Owner membukanya lagi di Keuangan, tab Tutup buku |
| `permission denied` | Kolom atau perintah itu memang tidak diizinkan di `..._access.sql` |

## Menyambungkan mesin absensi Fingerspot

Butuh aplikasi yang sudah online dengan HTTPS. Webhook tidak bisa mengirim ke `localhost`.

1. Di Developer Fingerspot.io, daftarkan mesin dengan Cloud ID-nya, lalu buat API token.
2. Isi `FINGERSPOT_API_TOKEN` di pengaturan server. Jangan simpan di Git atau kirim lewat chat.
3. Di aplikasi, buka **Absensi > Mesin & PIN > Tambah mesin** dan isi Cloud ID yang sama.
4. Salin alamat webhook di bawah nama mesin ke pengaturan webhook di Developer Fingerspot.io.
5. Coba scan sekali. Tulisan "Terakhir kirim" harus berubah, dan PIN yang belum dikenal muncul di halaman itu.
6. Pasangkan setiap PIN ke orangnya, dan isi jadwal masuk karyawan.

Kalau alamat webhook bocor, pilih **Ubah > Buat alamat baru**, lalu ganti juga di Developer Fingerspot.io.
Kalau webhook sempat mati, pakai **Tarik data** untuk mengambil yang terlewat, paling lama 60 hari ke belakang.
