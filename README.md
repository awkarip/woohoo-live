# Woohoo Live

Sistem web untuk agensi live streaming: mencatat sesi live, host, akun TikTok, dan kas, lalu merekapnya per bulan. Sistem ini menggantikan Google Sheets + Apps Script dengan Next.js (App Router), TypeScript, dan Supabase.

> **Status: script impor Tahap 6 selesai, belum dipasang di Supabase.** Semua fitur Tahap 1-5 dan impor Oktober 2026 sudah lulus tes di database lokal. Belum ada yang dijalankan di proyek Supabase asli.

## Kenapa Pindah

| Masalah sekarang | Di sistem baru |
| :--- | :--- |
| Hak akses mengikuti izin membuka sheet | Hak akses per peran, ditegakkan di database (RLS) |
| Makin banyak data, makin lambat, karena tab harus dibaca sampai habis | Query hanya mengambil bulan yang dibuka |
| Satu nilai di kolom rumus bisa merusak satu tab | Rumus ada di kode dan punya tes |
| Bulan lama masih bisa berubah | Tutup buku per bulan |

## Arsitektur

| Bagian | Teknologi | Tugas |
| :--- | :--- | :--- |
| Web | Next.js, TypeScript, Tailwind CSS | Dashboard owner dan officer |
| Database | Supabase (PostgreSQL) | Data, RLS, function, audit log |
| Login | Supabase Auth | Pengguna diundang, tanpa pendaftaran umum |
| Hosting | Vercel atau setara | Menjalankan web |

Pakai versi stabil terbaru saat proyek dibuat, lalu kunci lewat `package-lock.json`.

```text
Browser ──▶ Next.js ──▶ Supabase (RLS memeriksa agensi dan peran) ──▶ PostgreSQL
                                                                        └─▶ audit_logs
```

Satu app, bukan monorepo, dan **online saja**. Pencatatan ini dikerjakan admin di kantor, jadi sinkronisasi offline hanya menambah risiko data bentrok.

## Fitur

| Halaman | Route | Isi | Di sistem lama |
| :--- | :--- | :--- | :--- |
| Beranda | `/overview` | Koin, omzet, kas, tren harian, data belum lengkap | Ada |
| Input Live | `/sessions` | Isi banyak host sekaligus, akun 2, ubah data | Ada |
| Rekap | `/recap` | Per host, akun, dan hari, bisa diunduh ke Excel | Ada, CSV saja |
| Kas | `/cash` | Uang masuk dan keluar | Ada |
| Host & Akun | `/roster` | Tambah, ubah, nonaktifkan | Ada |
| Pengaturan | `/settings` | Kurs dan saldo awal. Kategori, pengguna, dan tutup buku belum ada | Diedit di sheet |
| Verifikasi sesi | `/sessions` | Setujui atau tolak | Baru |
| Impor Backstage | Belum ditentukan | Unggah ekspor TikTok, cek selisih | Baru |

## Tahap Migrasi

Satu tahap harus lulus sebelum lanjut ke tahap berikutnya.

| Tahap | Kerjakan | Lulus kalau |
| :--- | :--- | :--- |
| 0. Keputusan (selesai) | Rancangan sistem | Rancangan disetujui |
| 1. Pondasi (selesai) | Proyek Next.js, lint, typecheck, tes, rumus, kerangka halaman | Semua perintah di bawah berjalan |
| 2. Database & akses (kode selesai) | Supabase uji coba, skema, RLS, login, audit log, data palsu | Tes tiap peran lulus, officer tidak bisa membaca gaji lewat API, dan agensi A tidak bisa membaca atau mengubah data agensi B |
| 3. Host & Akun (selesai) | Daftar, tambah, ubah, nonaktifkan | Nama ganda ditolak, nama mirip diperingatkan |
| 4. Input Live (selesai) | Input banyak host, akun 2, ubah | Semua masuk atau tidak sama sekali |
| 5. Kas, Beranda, Rekap (selesai) | Kas, kurs, saldo, grafik, ekspor Excel | Rumus sama dengan sistem lama |
| 6. Impor data (kode selesai) | Script impor ke proyek uji coba | Semua total dan setiap baris cocok (di database lokal: sudah cocok) |
| 7. Fitur baru | Verifikasi, impor Backstage, tutup buku | File Backstage asli terbaca benar |
| 8. Jalan paralel | Isi dua sistem, bandingkan tiap minggu | Satu tutup bulan penuh cocok |
| 9. Pindah | Impor akhir ke produksi, sheet dijadikan hanya baca | Backup sudah dicoba dipulihkan |

Tahap 2 dan 6 baru dianggap lulus setelah dijalankan di proyek Supabase uji coba.

Selama tahap 8, **spreadsheet tetap yang resmi**. Kalau sistem baru bermasalah, kembali ke spreadsheet tanpa kehilangan data.

## Impor Data

**Sumber**: ekspor `.xlsx` terbaru dari WOOHOO MASTER.

**Aturan**:

1. File asal hanya dibaca. Simpan di luar repo.
2. Kode lama (`S0001`, `H01`, `AK01`, `K0001`) dan nomor baris asal ikut disimpan.
3. Jam dan durasi diubah dari pecahan hari ke menit bulat.
4. Script aman dijalankan ulang: data yang sama tidak masuk dua kali.
5. Data bermasalah **tetap masuk apa adanya** dan ditandai. Jangan diperbaiki dengan tebakan.
6. Setelah impor, cetak laporan perbandingan. Satu selisih saja berarti gagal.
7. Kode yang sudah ada di database dilewati, tidak ditimpa. Kalau isinya berbeda dari file, laporannya gagal dan menyebut kodenya.

**Cara menjalankan**:

```bash
# Uji di memori. Tidak menyentuh database mana pun.
npm run db:import -- "D:\folder\WOOHOO_MASTER.xlsx"

# Tulis ke Supabase. Uji di memori dijalankan dulu, dan harus lulus.
npm run db:import -- "D:\folder\WOOHOO_MASTER.xlsx" --write --agency "NAMA AGENSI" --project KODE_PROYEK
```

**Patokan** angka untuk memeriksa impor disimpan di luar repo, karena berisi data keuangan. Script juga membandingkan hasilnya sendiri dengan file asal dan tab Cek Total. Total yang sama belum tentu orangnya benar, jadi koin tiap host dan setiap baris ikut dicocokkan.

Data lama ada yang statusnya kosong, tanpa jam masuk, atau punya koin walau tidak `HADIR`. Koinnya ikut dihitung di total asal, jadi jangan dikosongkan dan jangan diperiksa memakai validasi input baru.

## Sudah Diputuskan

| Tanggal | Keputusan |
| :--- | :--- |
| 31 Desember 2026 | Semua data dipisah dengan `agency_id` dan RLS. |
| 31 Desember 2026 | Input Live memakai satu baris per host per hari, bukan per shift. |

## Belum Diputuskan

| Pertanyaan | Penjawab | Asumsi sementara |
| :--- | :--- | :--- |
| Officer boleh melihat gaji, saldo, dan laba/rugi? | Owner | Tidak boleh |
| Kasbon juga disembunyikan dari officer? | Owner | Ya |
| Live lewat tengah malam masuk tanggal mana? | Owner | Tanggal mulai live |
| Paket hosting apa? Cek aturan pemakaian komersial dan harga terbaru. | Developer | Belum ada |

Dua yang pertama sudah dibangun memakai asumsi sementaranya. Kalau jawabannya beda, hak akses di database harus diubah.

## Setup Lokal

```bash
npm install
npm run dev        # http://localhost:3000
```

Tanpa `.env.local`, aplikasi jalan dalam **mode contoh**: data palsu, tanpa login. Perubahan disimpan di memori dan hilang saat server dimatikan. Untuk memakai Supabase, ikuti [docs/RUNBOOK.md](./docs/RUNBOOK.md).

| Variabel | Isi |
| :--- | :--- |
| `SUPABASE_URL` | Alamat proyek Supabase |
| `SUPABASE_PUBLISHABLE_KEY` | Kunci publik. Hanya dibaca server, karena browser tidak menghubungi Supabase langsung |
| `SUPABASE_SECRET_KEY` | Hanya untuk impor dan tugas admin. Melewati RLS, jangan sampai ke browser |
| `DEMO_ROLE` | Peran di mode contoh: `owner` atau `officer` |
| `DEMO_MODE` | Isi `true` untuk memaksa mode contoh, misalnya untuk demo produk. Jangan dipakai di produksi |

Di komputer lokal, pakai proyek Supabase **uji coba**, bukan produksi.

## Perintah

```bash
npm run dev          # Mode pengembangan
npm run lint         # Kerapian kode
npm run typecheck    # Pemeriksaan tipe
npm test             # Semua tes
npm run test:rls     # Hak akses dan aturan database saja
npm run db:seed      # Isi proyek uji coba dengan data palsu
npm run db:import    # Impor WOOHOO MASTER, lihat bagian Impor Data
npm run build        # Build produksi
```

Tes RLS memakai PostgreSQL di dalam Node (PGlite) dengan migration yang sama, jadi tidak butuh Docker atau internet.

## Dokumen

- **[AGENTS.md](./AGENTS.md)**: aturan kode, model data, aturan bisnis, dan hak akses. Baca sebelum mengubah apa pun.
- **[docs/RUNBOOK.md](./docs/RUNBOOK.md)**: deploy, backup, pemulihan, dan penanganan masalah. Bagian deploy dan backup ditulis sebelum Tahap 9.
