# Woohoo Live — Engineering & Architecture Rules

Aturan ini berlaku untuk semua yang mengubah kode, baik developer maupun AI agent. Tujuannya: angka selalu benar, data gaji tidak bocor, dan kode mudah diserahterimakan.

Pengembangnya masih pemula. AI agent wajib menjelaskan perubahan dengan singkat dalam bahasa Indonesia.

> **Status: script impor Tahap 6 selesai.** Skema, RLS, login, Host & Akun, Input Live, Kas, kurs, saldo awal, ekspor Excel, dan impor sudah ada, tapi belum dipasang di proyek Supabase asli. Pengaturan kategori, pengguna, dan tutup buku belum dibuat. Urutan pengerjaan ada di [README.md](./README.md).
>
> Next.js di proyek ini versi 16, dan beberapa API-nya berbeda dari versi lama. Baca `node_modules/next/dist/docs/` sebelum memakai API yang belum ada contohnya di kode.

---

## 1. Layout & Batas Folder

Satu aplikasi Next.js, bukan monorepo. Pemakainya cuma owner dan officer lewat satu dashboard, jadi belum ada alasan memecah app.

```text
src/
  app/               # Rute saja: alamat, judul, layout, loading, error
  features/          # Isi halaman, satu folder per fitur
    overview/        # Beranda
    sessions/        # Input Live
    recap/           # Rekap per host, akun, hari
    cash/            # Kas
    roster/          # Host & Akun
    settings/        # Kurs dan saldo awal
    auth/            # Login, belum punya akses
    shell/           # Menu dan kerangka dashboard
  components/        # Komponen UI yang dipakai lebih dari satu fitur
  domain/            # Rumus bisnis: fungsi murni, tanpa React dan tanpa Supabase
  data/              # Semua query dan mutasi Supabase
  lib/               # Alamat halaman, client Supabase, format angka/tanggal, util umum
supabase/
  migrations/        # Skema, RLS, function, trigger
  tests/             # Tes hak akses per peran
scripts/             # seed-demo untuk data palsu, import/ untuk spreadsheet lama
docs/                # Panduan tanpa data asli
```

Isi satu fitur:

```text
src/features/cash/
  CashPage.tsx       # Dipanggil rute, merangkai data dan komponen
  export-cash.ts     # Isi route handler /cash/export
  components/        # Tabel, form, dialog khusus fitur ini
  hooks/             # State khusus fitur ini
  lib/               # Helper khusus fitur ini
```

- **Rute dan isi dipisah.** File di `src/app/` hanya meneruskan `searchParams` ke komponen halaman dan mengatur judul. Query, rumus, dan tampilan ditulis di `src/features/`.
- **Alamat halaman** diambil dari `ROUTES` di `src/lib/routes.ts`, tidak ditulis langsung. Mengganti alamat cukup di file itu dan nama folder di `src/app/`.
- **Arah impor**: `app` → `features` → `data` → `domain`. Arah sebaliknya dilarang.
- **Antar fitur** tidak boleh saling mengimpor. Yang dipakai bersama dipindah ke `src/components`, `src/lib`, atau `src/domain`. Di dalam satu fitur, pakai path relatif.
- Aturan di atas dijaga `npm run lint`.
- **Sistem lama terpisah**: jangan mengubah `woohoo-code-kit` (Apps Script) dari repo ini. Sistem itu tetap sumber resmi sampai masa paralel selesai.

---

## 2. Ukuran File & Modularitas

- **File di `src/app/`** paling panjang 40 baris. **Komponen halaman** seperti `CashPage.tsx` targetnya ≤ 120 baris. Batas keras semua file 400 baris.
- **Pecah komponen** (modal, tabel, form) yang lewat **~120 baris**.
- **Rumus dilarang di JSX.** Terlambat, omzet, rekap, saldo, dan kelengkapan data ditulis di `src/domain/` dan punya unit test.
- **State**: maksimal 6–8 `useState` per komponen. Lebih dari itu pakai `useReducer` atau custom hook.
- **Filter di URL**: bulan, tab, urutan, dan halaman disimpan di search params supaya aman saat refresh dan bisa dibagikan. Pengecualian: urutan di form yang sedang diisi, karena pindah URL menghapus isian.

---

## 3. Model Data

Skema mendukung lebih dari satu agensi, dan datanya tidak boleh tercampur.

- **Semua tabel data punya `agency_id`** yang wajib diisi. Di tabel `agencies`, `id` adalah agensinya.
- **Relasi ikut membawa agensi**: foreign key memakai pasangan `(agency_id, host_id)`, begitu juga akun, sesi, dan kategori. Tanpa ini, sesi agensi A bisa menunjuk host agensi B.
- **Unik per agensi**, bukan global: kode, nama host, username akun, dan kurs per bulan. Dua agensi boleh sama-sama punya `H01`.
- **Jangan menulis hal khusus Woohoo di kode**: nama, logo, kurs, kategori, dan saldo awal adalah data per agensi.

| Tabel | Isi | Asal di spreadsheet |
| :--- | :--- | :--- |
| `agencies` | Nama, logo, status agensi | — |
| `members` | Pengguna, agensi, peran (`owner` / `officer`), status | Tab Akses |
| `hosts` | Kode `H01`, nama, tipe, status, catatan | Tab Host |
| `tiktok_accounts` | Kode `AK01`, username, status, catatan | Tab Akun |
| `live_sessions` | Satu baris per host per tanggal: kode `S0001`, status, jadwal, jam masuk, keterangan | Tab Sesi A–C, F–H, Q |
| `live_session_accounts` | Hasil per akun dalam satu sesi: slot 1 atau 2, akun, durasi, koin, USD, pelanggaran | Tab Sesi D–E, I–P |
| `cash_categories` | Nama, tipe, kelompok, `is_sensitive` | Tab Kategori |
| `cash_transactions` | Kode `K0001`, tanggal, keterangan, kategori, tipe, qty, nominal, catatan | Tab Kas |
| `exchange_rates` | Kurs USD per bulan | Tab Pengaturan |
| `monthly_closings` | Saldo awal dan status tutup buku per bulan | Tab Pengaturan, Tren Bulanan |
| `audit_logs` | Pelaku, waktu, data sebelum dan sesudah | Tab Log |

- `exchange_rates` dan `monthly_closings` **sengaja dipisah**. RLS bekerja per baris, bukan per kolom: officer perlu kurs, tapi tidak boleh melihat saldo.
- Kolom turunan (total koin, terlambat, omzet, saldo berjalan) **tidak disimpan**. Hitung dari data asal. Pengecualian: saldo yang dibekukan saat tutup buku.
- Baris hasil impor menyimpan `source_row`, supaya bisa dilacak ke file asal. `Akun Asli` juga ikut disimpan.

### Tipe data

| Data | Simpan sebagai | Jangan |
| :--- | :--- | :--- |
| Tanggal live / kas | `date` | `timestamptz`, karena bisa bergeser hari |
| Jam jadwal dan jam masuk | menit sejak 00:00, `smallint` | Pecahan hari seperti di spreadsheet |
| Durasi | menit, `integer` | Teks `8:05` |
| Koin, nominal rupiah | `bigint` | `float` |
| USD, kurs, qty | `numeric` | `float` |
| Pelanggaran | `text`, bisa berisi `39%+39,50%` | Angka |

---

## 4. Aturan Bisnis yang Tidak Boleh Dilanggar

Aturan ini berasal dari sistem yang berjalan sekarang. Mengubahnya butuh persetujuan owner. Kalau ada aturan yang perlu dibedakan, jadikan pengaturan per agensi, bukan `if` nama agensi.

1. **Satu host, satu sesi per tanggal**: `unique (agency_id, host_id, session_date)`.
2. **Akun 1 dan akun 2 tidak boleh sama** dalam satu sesi.
3. **Terlambat** = (jam masuk − jadwal) dalam putaran 24 jam. Hasil 12 jam atau lebih berarti datang lebih awal, jadi 0. Kalau jadwal atau jam masuk kosong, hasilnya 0.
4. **Omzet** = total USD × kurs bulan itu. Bulan tanpa kurs memakai kurs bulan terakhir sebelumnya. Mengubah kurs satu bulan tidak boleh mengubah bulan yang punya kurs sendiri. Pembulatan dilakukan di akhir.
5. **Tidak hadir**: input baru dengan status selain `HADIR` tidak boleh punya jam masuk, durasi, koin, atau USD.
6. **Hadir**: input baru wajib punya akun, jam masuk, dan durasi.
7. **Data lama boleh tidak lengkap.** Aturan 5 dan 6 berlaku untuk input baru dan perubahan, **bukan impor**. Jangan jadikan `CHECK` yang menolak data lama, dan jangan mengosongkan koinnya. Tandai `needs_review`.
8. **Tipe kas disimpan di transaksi**, tidak diambil dari kategori saat menghitung. Di data Oktober ada transaksi yang tipenya berbeda dari kategorinya.
9. **Kode tidak pernah diganti atau dipakai ulang.** Host dan akun dinonaktifkan, tidak dihapus. Nama yang sama ditolak, nama yang mirip harus disetujui pengguna.
10. **Bulan yang sudah tutup buku** menolak tambah, ubah, dan hapus di database. Hanya owner yang bisa membukanya, dan tercatat di log.
11. **Input banyak host** bersifat semua masuk atau tidak sama sekali. Jalankan dalam satu function Postgres (`save_live_sessions`).
12. **Zona waktu Asia/Jakarta.** "Hari ini" tidak boleh diambil dari jam server.

---

## 5. Keamanan & Hak Akses

**Hak akses ditegakkan di database, bukan dengan menyembunyikan menu.**

| Data | Owner | Officer |
| :--- | :---: | :---: |
| Sesi, host, akun | Baca, tambah, ubah | Baca, tambah, ubah |
| Kas biasa | Baca, tambah, ubah | Baca, tambah, ubah |
| Kas kategori sensitif (gaji) | Baca, tambah, ubah | **Tidak ada akses** |
| Kurs | Baca, ubah | Baca |
| Saldo, laba/rugi, tutup buku | Baca, ubah | **Tidak ada akses** |
| Pengguna, kategori | Baca, ubah | Baca kategori yang tidak sensitif |
| Audit log | Baca | **Tidak ada akses**, karena isinya bisa memuat gaji |

- **RLS aktif di setiap tabel**, dimulai dari tolak semua. Setiap policy memeriksa `agency_id` dan peran. Pengguna tidak boleh mengubah peran atau agensinya sendiri.
- **`agency_id` dari browser tidak dipercaya.** Database memeriksanya dengan keanggotaan pengguna, termasuk di dalam function, cache, dan file di Storage.
- **Owner hanya berkuasa di agensinya sendiri.** Tidak ada peran di aplikasi yang bisa melihat semua agensi. Agensi baru dibuat developer lewat SQL, lihat `docs/RUNBOOK.md`.
- **Sensitif ditentukan `is_sensitive`**, bukan dengan mencari kata "gaji" di nama kategori.
- **Tidak ada jalan samping**: view, function, total, ekspor, dan pesan error ikut aturan yang sama. View memakai `security_invoker = true`. Function `security definer` harus punya alasan tertulis, `search_path` tetap, dan pemeriksaan peran sendiri.
- **Secret key Supabase** hanya untuk script impor dan tugas admin di server. Jangan pakai untuk melayani halaman, dan jangan diberi awalan `NEXT_PUBLIC_`.
- **Sesi login disimpan di cookie HttpOnly.** Browser tidak menghubungi Supabase langsung, dan `src/proxy.ts` bukan penjaga data.
- **Pendaftaran umum dimatikan.** Pengguna diundang owner. Pengguna nonaktif langsung kehilangan akses data.
- **Data asli dilarang masuk repo**: nama host, gaji, email, isi spreadsheet, total keuangan klien, dan screenshot berisi data. Tes dan contoh memakai data palsu. Repo ini bisa dibaca umum.
- **Dua proyek Supabase**: uji coba dan produksi. Data asli baru masuk setelah tes RLS lulus.
- **Tanya dulu** sebelum menjalankan migration, impor, atau deploy ke produksi.

---

## 6. Akses Data & Query

- **Supabase adalah satu-satunya sumber data.** `localStorage` hanya untuk preferensi tampilan.
- **Online saja.** Tidak ada mode offline atau Dexie. Kalau koneksi putus saat menyimpan, isian tetap ada di layar dan pengguna diberi tahu.
- Query hanya ditulis di `src/data/`, tidak tersebar di komponen. Halaman memanggil `src/data/queries.ts`, yang memilih `supabase/` atau `demo/`. Kalau menambah query, isi keduanya.
- **Baris dari Supabase diperiksa dengan zod** di `src/data/supabase/rows.ts` sebelum dipakai.
- **Selalu dibatasi** bulan atau rentang tanggal. Jangan mengambil seluruh tabel. Daftar panjang memakai pagination 25–50 baris.
- **Total dihitung dari seluruh data periode itu**, bukan dari baris yang sedang tampil. Supabase membatasi jumlah baris per permintaan tanpa pesan error, jadi pakai `fetchAll()` atau hitung di function Postgres.
- **Hati-hati JOIN**: satu sesi bisa punya dua baris akun. Jumlahkan per sesi dulu sebelum menghitung hari hadir atau terlambat.
- **Skema hanya berubah lewat file migration baru.** Jangan mengedit migration yang sudah dijalankan atau mengubah tabel lewat dashboard.
- **Audit log diisi trigger** untuk setiap tambah, ubah, dan hapus.

---

## 7. Validasi, Error & Tampilan

- **Form memakai `FormDialog` dan `Field`** dari `src/components`. Server Action-nya ada di `src/data/*-actions.ts`, memanggil `getViewer()` lebih dulu, dan mengembalikan `FormState`. Isian pengguna tidak boleh hilang saat server menolak.
- **Validasi dua lapis**: form dan server memakai skema yang sama. Database menjaga aturan yang mutlak.
- **Format input Indonesia**: `250.000`, `13,67`, `8:05`. Tolak isian yang meragukan, jangan ditebak. Contoh: USD `1.500` ditolak, karena bisa berarti 1500 atau 1,5.
- **Empat kondisi** wajib ada di setiap tampilan data: Loading, Empty, Error, Success.
- `error.tsx`, `loading.tsx`, dan `not-found.tsx` wajib ada di `src/app/`.
- Jangan membuat `catch {}` kosong. Pesan error menyebut apa yang salah dan cara memperbaikinya, misalnya nama host dan kolomnya.
- Jangan memakai `window.alert()`, `confirm()`, atau `prompt()`. Pakai dialog dan toast internal.
- **Peringatkan isian yang belum disimpan** sebelum pindah halaman atau tanggal. Pasang `UnsavedChanges` selama ada isian, dan pindahkan halaman lewat `requestNavigation()`, bukan `router.push()` langsung.
- **Ekspor Excel** memakai `src/lib/excel.ts`. Teks selalu disimpan sebagai sel teks, jadi `=1+1` tidak dijalankan sebagai rumus. Kalau nanti ada ekspor CSV, teks yang diawali `=`, `+`, `-`, atau `@` harus diberi petik.
- **Route ekspor** memanggil `getViewer()` dan membaca lewat `src/data/queries.ts`, supaya isinya mengikuti hak akses. Total kas tidak ditulis untuk officer.
- Input Live harus nyaman dipakai di HP.

---

## 8. TypeScript, Nama & Quality Gate

- **0 `any`**, **0 `@ts-ignore` / `@ts-expect-error`**, **0 `console.log`** di `src/`.
- Tipe tabel dihasilkan dari Supabase setelah proyeknya ada. Sampai saat itu, bentuk baris ditentukan skema zod.
- Komponen `PascalCase.tsx`, hook `useCamelCase.ts`, file lain dan route `kebab-case`.
- Kode, tabel, dan kolom memakai bahasa Inggris. Semua teks yang dilihat pengguna memakai bahasa Indonesia.

Wajib lulus sebelum pekerjaan disebut selesai:

```bash
npm run lint
npm run typecheck
npm test
```

Tes yang wajib ada:

- **Rumus di `domain/`**, termasuk lewat tengah malam, datang lebih awal, kurs kosong, dua akun, dan pergantian bulan.
- **RLS**, dengan login sebagai owner, officer, pengguna nonaktif, dan owner agensi lain. Coba baca, tambah, ubah, dan hapus. Data palsu selalu berisi minimal dua agensi. Jalankan ulang setiap policy berubah.
- **Impor**, dengan data palsu di `scripts/import/import.test.ts`. Setelah mengubah script impor, jalankan juga `npm run db:import` dengan file asli. Hasilnya harus `HASIL: semua cocok`. Laporannya hanya menyebut kode, jangan menambahkan nama host.

---

## 9. Di Luar Cakupan

Jangan dikerjakan tanpa persetujuan tertulis: hitung gaji, jadwal booth, portal atau login host, LMS, sinkronisasi otomatis TikTok, aplikasi mobile, landing page, pendaftaran umum, dan halaman pindah agensi.

Dukungan multi-agensi cukup berupa skema, RLS, dan tes pemisahan data.

`blueprint-dashboard-live-stream.md` berisi ide jangka panjang, bukan daftar kerja. Kalau isinya berbeda dengan dokumen ini, ikuti dokumen ini.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
