# Woohoo Dashboard — Engineering & Architecture Rules

Aturan ini berlaku untuk semua yang mengubah kode, baik developer maupun AI agent. Tujuannya: angka selalu benar, data gaji tidak bocor, dan kode mudah diserahterimakan.

Pengembangnya masih pemula. AI agent wajib menjelaskan perubahan dengan singkat dalam bahasa Indonesia.

> **Status: script impor Tahap 6 selesai.** Skema, RLS, login, Host & Akun, Input Live, Kas, kurs, saldo awal, ekspor Excel, dan impor sudah ada, tapi belum dipasang di proyek Supabase asli. Verifikasi sesi dan tutup buku juga sudah ada. Impor Backstage sudah ada, tapi belum diuji dengan file asli. Pengaturan pengguna belum dibuat. Urutan pengerjaan ada di [README.md](./README.md).
>
> Next.js di proyek ini versi 16, dan beberapa API-nya berbeda dari versi lama. Baca `node_modules/next/dist/docs/` sebelum memakai API yang belum ada contohnya di kode.

---

## 1. Layout & Batas Folder

Satu aplikasi Next.js, bukan monorepo. Owner dan manager memakai satu dashboard, dan host memakai halaman laporannya sendiri, jadi belum ada alasan memecah app.

```text
src/
  app/               # Rute saja: alamat, judul, layout, loading, error
  features/          # Isi halaman, satu folder per fitur
    overview/        # Beranda
    sessions/        # Input Live dan pemeriksaan laporan host
    attendance/      # Absensi dari mesin, PIN, dan koreksi
    recap/           # Rekap per host, akun, hari
    cash/            # Kas
    finance/         # Keuangan: saldo rekening, buku kas, laba rugi, pencairan, utang piutang
    payroll/         # Gaji host, slip, dan aturan gaji
    roster/          # Host & Akun
    settings/        # Kurs, rekening, kategori, profil, aturan gaji, akun, riwayat
    my-schedule/     # Halaman awal karyawan: jadwal miliknya per hari
    host-report/     # Halaman khusus host: kirim laporan setelah live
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
- **Jangan menyalin pembantu yang sudah ada**: jawaban server action di `src/data/action-result.ts`, pemeriksa isian di `src/domain/parse-result.ts`, kelas tabel dan tombol di `src/components/styles.ts`, dan simpan yang tahan koneksi putus di `src/lib/try-save.ts`.
- **Sumber data dipecah per topik**: `src/data/supabase/source.ts` dan `src/data/demo/source.ts` hanya menggabungkan `live`, `cash`, `wallets`, `payroll`, dan seterusnya. Fungsi baru ditulis di file topiknya, di kedua sumber.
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
| `agency_settings` | Alamat, penyetuju slip, dan pilihan jam masuk per agensi | — |
| `members` | Pengguna, agensi, peran (`owner` / `manager` / `talent_manager` / `production`), status | Tab Akses |
| `hosts` | Kode `H01`, nama, tipe, status, catatan | Tab Host |
| `tiktok_accounts` | Kode `AK01`, username, status, catatan | Tab Akun |
| `live_sessions` | Satu baris per host per tanggal: kode `S0001`, status, jadwal, jam masuk, keterangan | Tab Sesi A–C, F–H, Q |
| `live_session_accounts` | Hasil per akun dalam satu sesi: slot 1 atau 2, akun, durasi, koin, USD, pelanggaran | Tab Sesi D–E, I–P |
| `session_reviews` | Hasil pemeriksaan owner per sesi: disetujui atau ditolak, dan alasannya. Tidak ada baris berarti belum diperiksa | — |
| `cash_categories` | Nama, tipe, kelompok, `is_sensitive`, `in_profit_loss` | Tab Kategori |
| `cash_transactions` | Kode `K0001`, tanggal, keterangan, kategori, tipe, qty, nominal, rekening, penerima, nomor bukti, lokasi foto nota, catatan | Tab Kas |
| `wallets` | Rekening: nama, jenis, status. Tepat satu `is_default` per agensi | — |
| `wallet_transfers` | Kode `T0001`, tanggal, rekening asal dan tujuan, nominal | — |
| `debts` | Piutang, hutang, dan kasbon. Kode `P0001`, host, karyawan, atau nama, jatuh tempo, jumlah, status | — |
| `payroll_rules` | Tarif gaji per agensi | Pengaturan Report |
| `staff` | Karyawan selain host. Kode `KR01`, divisi, jabatan, cara digaji (bulanan, harian, proyek), dan tarifnya | — |
| `investors` | Kode `IV01`, nama, catatan. Modalnya dihitung dari kas dengan `investor_id` | — |
| `creators` | Host luar, yaitu akun yang tidak dipegang agensi. Kode `HL001`, username, sub agent | — |
| `agents` | Sub agent. Kode `SA01`, nama, agen yang membinanya | — |
| `bonus_rules` | Syarat tier dan tabel bonus host luar per agensi | — |
| `partner_slips` | Kode `B0001`. Hasil sebulan dan bonus host luar, atau bayaran sub agent | — |
| `attendance_devices` | Mesin absensi. Kode `M01`, Cloud ID, kunci webhook | — |
| `attendance_pins` | Nomor user di mesin milik host atau karyawan siapa, dan jadwal biasanya | — |
| `attendance_scans` | PIN dan jam scan dari mesin, dibulatkan ke menit | — |
| `attendance_corrections` | Jam masuk dan pulang pengganti per orang per tanggal, dan alasannya | — |
| `attendance_schedules` | Jadwal host dan karyawan per tanggal. `start_min` kosong berarti libur, tidak ada baris berarti belum dijadwalkan | — |
| `schedule_day_colors` | Warna kepala kolom hari di jadwal per tanggal. Hanya tampilan, tidak ikut public holiday. Tidak ada baris berarti abu-abu | — |
| `members.staff_id` | Akun tim milik karyawan siapa, untuk Jadwal saya. Jadwalnya dibaca lewat `my_schedule()`, yang selalu memakai akun yang login | — |
| `host_logins` | Login milik host siapa. Terpisah dari `members` | — |
| `live_reports` | Laporan host setelah live, lokasi 3 foto bukti, status pemeriksaan, dan sesi yang diisinya | — |
| `payslips` | Kode `G0001`, isian owner per host atau karyawan per bulan, dan isi slip saat dibayar | Input Bulanan, Slip Gaji |
| `exchange_rates` | Kurs USD per bulan | Tab Pengaturan |
| `monthly_closings` | Saldo awal, status tutup buku, serta saldo akhir dan laba saat ditutup | Tab Pengaturan, Tren Bulanan |
| `audit_logs` | Pelaku, waktu, data sebelum dan sesudah | Tab Log |

- `exchange_rates` dan `monthly_closings` **sengaja dipisah**. RLS bekerja per baris, bukan per kolom: manager perlu kurs, tapi tidak boleh melihat saldo.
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
13. **Saldo awal ada di rekening utama.** Rekening lain mulai dari 0 dan diisi lewat transfer, jadi jumlah saldo semua rekening selalu sama dengan saldo agensi.
14. **Transfer bukan pemasukan atau pengeluaran.** Biaya adminnya dicatat sebagai kas keluar.
15. **Laba rugi** dihitung dari kas, dengan tipe dari transaksi. Kategori dengan `in_profit_loss = false` tidak ikut. Omzet dari koin hanya pembanding, jangan dijumlahkan.
16. **Pembayaran tagihan adalah transaksi kas** dengan `debt_id`. Tidak ada tabel pembayaran, dan sisa tagihan selalu dihitung dari kas. Total bayar tidak boleh melebihi tagihan.
17. **Kasbon** hanya memakai kategori yang tertutup untuk manager dan di luar laba rugi. Uang keluarnya harus sama dengan jumlah kasbon.
18. **Pencairan TikTok** adalah kas masuk dengan `payout_kind` dan `payout_month`, yaitu bulan live yang dibayar, bukan bulan uangnya masuk. Gift dan sosbuzz ditarik per akun (`payout_account_id`). Sosbuzz adalah uang Saweria. Saweria di isian gaji tidak otomatis menjadi kas; selisihnya dihitung `saweriaStatus()`. Komisi agensi cair sekaligus untuk semua host. Banyak akun bisa dicatat sekaligus (`saveWithdrawals`): rekening dipilih per baris, satu akun boleh dipecah, dan kalau satu baris ditolak tidak ada yang tersimpan. Mengumpulkan uang ke rekening utama adalah pindah saldo, bukan kas masuk. Hanya gift yang dibandingkan dengan USD live, memakai angka sebelum potongan (`payout_gross`). Saldo dan laba rugi selalu memakai uang yang diterima (`amount`). Bagian host luar dari komisi diambil dari rincian di `partner_slips`, sisanya milik akun agensi.
19. **Rumus gaji hanya di `src/domain/payroll.ts` (host), `src/domain/staff.ts` (karyawan), dan `src/domain/creator.ts` (bonus host luar).** Tarif asli tidak boleh ditulis di kode, tes, atau dokumen.
20. **Slip yang sudah dibayar terkunci** dan memakai angka yang disimpan saat itu, walaupun aturan atau data live-nya berubah.
21. **Membayar gaji** mencatat uang keluar sebesar gaji bersih ditambah potongan kasbon, lalu pelunasan kasbon sebagai uang masuk. Gaji yang diketik langsung di Kas (`typedSalaries`) tidak tersambung ke slip, jadi halaman Gaji memperingatkan sebelum tercatat dua kali.
22. **Verifikasi sesi** hanya oleh owner. Sesi yang diubah setelah diperiksa harus diperiksa lagi. Hasilnya tidak mengubah total koin atau gaji, hanya memberi peringatan.
23. **Tutup buku berurutan** sejak bulan saldo awal, dan hanya setelah bulannya selesai. Yang bisa dibuka lagi hanya bulan terakhir yang ditutup.
24. **Modal investor** hanya memakai kategori yang tertutup untuk manager dan di luar laba rugi. Pengembaliannya tidak boleh melebihi modalnya. Bagi hasil belum ada aturannya, jadi jangan dihitung sebelum disetujui owner.
25. **Foto nota** mengikuti akses transaksi kasnya. Foto lama tidak ditimpa atau dihapus, dan setelah tutup buku tidak bisa diganti.
26. **Hasil live host luar bukan omzet.** Yang masuk ke agensi hanya komisinya. Satu username tidak boleh aktif di `tiktok_accounts` dan `creators` sekaligus, supaya tidak dihitung dua kali.
27. **Bonus host luar** butuh Berlian, hari, dan jam live sekaligus. Dipakai tier tertinggi yang hari dan jamnya terpenuhi, lalu batas Berlian tertinggi yang tercapai. Setelah dibayar, hanya komisinya yang boleh diubah.
28. **Scan absensi tidak pernah diubah atau dihapus.** Yang salah diperbaiki lewat koreksi dengan alasan. Data wajah, sidik jari, dan foto dari mesin tidak boleh disimpan.
29. **Masuk dan pulang ditentukan dari jam scan**, bukan tombol di mesin: scan pertama masuk, terakhir pulang, paling lama 16 jam. Shift malam milik tanggal jadwalnya. Rumusnya di `src/domain/attendance.ts`.
30. **Absensi tidak memotong gaji langsung.** Jam masuknya mengisi Input Live dan hari kerjanya mengisi slip karyawan harian, lalu tetap disimpan orang. Tidak ada scan bukan berarti tidak masuk.
31. **Telat di Absensi** memakai jadwal mingguan (`attendance_schedules`), lalu jadwal di Input Live, lalu jadwal biasa di PIN. Masuk di hari libur tidak dihitung telat. Jadwal hanya berisi jam masuk. Kolom `end_min` dan hitungan pulang cepat ada, tapi tidak dipakai di halaman. Input Live terisi dari jadwal dan status yang sama (`src/domain/session-prefill.ts`), tapi denda telat memakai jadwal yang tersimpan di sesinya. Kalau Absensi berubah setelah sesi disimpan, Input Live memperingatkan dan orang menekan **Samakan**, tidak pernah otomatis. Koin, USD, dan durasi tidak ikut diubah (`src/domain/session-sync.ts`). Cuti dan public holiday disimpan sebagai libur dengan keterangan, supaya tidak kena denda.
32. **Status tidak hadir** (izin, sakit, tanpa keterangan, cuti, public holiday) disimpan di `attendance_schedules.mark` dan menang dari status Input Live. Kalau ada scan, orangnya tetap dihitung hadir. **Tidak masuk** adalah hari lewat yang dijadwalkan tapi tidak ada scan, koreksi, atau statusnya. Yang belum punya PIN dan tanggal tanpa scan siapa pun tidak dihitung, karena mesinnya kemungkinan mati. Hasilnya tidak memotong gaji. **Persen kehadiran** di Rekap = hadir ÷ (hadir + izin + sakit + tanpa keterangan + tidak masuk), jadi cuti, public holiday, dan libur tidak menguranginya. Rumusnya di `src/domain/attendance-recap.ts`. **Nama di Jadwal** hanya bisa dipilih dari host dan karyawan yang terdaftar. Menghapus orang dari Jadwal berarti statusnya NONAKTIF dan jadwal setelah hari terakhirnya dikosongkan, bukan datanya dihapus (`src/data/people-actions.ts`).
33. **Input Live diisi dari laporan host**, dan form manual hanya cadangan yang dilipat (`src/domain/report-board.ts` menentukan siapa yang belum lapor). **Laporannya tidak langsung masuk.** Owner atau manager menyetujuinya dulu, dan menolak wajib dengan alasan. Setelah ditolak, host bisa memperbaikinya. Satu host tetap satu sesi per tanggal: laporan kedua di hari yang sama dijumlahkan, akun lain menjadi akun 2. Sesi yang sudah diketik manual tidak diubah, supaya tidak terhitung dua kali. Jam masuknya dari absensi atau diisi pemeriksa, bukan dari jam mulai live. Rumusnya di `src/domain/live-report.ts`.
34. **USD yang janggal hanya diperingatkan, tidak ditolak.** Normalnya USD = koin × $0,01 × 40%. Persen di kolom Pelanggaran menurunkan batas bawahnya, dan selisih sampai 10% dianggap wajar. Datanya tidak ikut "Setujui semua", dan peringatannya hilang setelah owner menyetujuinya. Rumusnya `usdProblem` di `src/domain/session.ts`.
35. **Laporan pelanggaran** di Rekap Live dihitung dari kolom Pelanggaran di Input Live. Tanda `+` berarti lebih dari sekali dalam satu live. **USD berkurang** = USD normal dikurangi USD yang diterima, paling kecil 0. Ini perkiraan dan tidak memotong gaji. Rumusnya di `src/domain/violation.ts`.
36. **Pembanding di Kas dan Beranda** dibuat adil: bulan berjalan dibandingkan dengan tanggal yang sama di bulan lalu, bulan yang sudah lewat dengan sebulan penuh, dan 7 hari dengan 7 hari sebelumnya (`comparableRange`). Beranda memakai pilihan periode yang sama dengan Keuangan (`PeriodControls`, `readPeriod`); "Hari ini" (`src/domain/today.ts`) selalu hari ini, dan "Perlu dikerjakan" berisi satu baris per jenis, gaji dan kasbon hanya untuk owner. Manager tidak melihat total hari, saldo, atau total pengeluaran, karena gajinya disembunyikan. Nominal boleh diketik `250rb` atau `1,5jt` (`parseMoney`). Rumusnya di `src/domain/cash-insight.ts` dan `src/domain/overview.ts`.
37. **Pindah halaman lewat menu samping**, bukan tab di atas halaman. Isi menunya, hak lihatnya, dan nama halaman ada di `src/lib/navigation.ts`, dan judul halaman memakai `pageTitle()`. `SegmentedLinks` hanya untuk menyaring isi satu kartu atau periode.
38. **Warna selalu lewat token di `globals.css`** (`bg-card`, `text-ink`, `bg-accent text-on-accent`, `text-danger`), karena ada mode gelap. Kesalahan memakai `danger`, bukan `accent`. Yang dicetak selalu terang. Kode warna jadwal dan gambar JPG tetap sama di kedua mode. Pilihan tema dan menu ciut disimpan di cookie (`src/lib/preferences.ts`).
39. **Slip gaji adalah dokumen resmi**, bukan tampilan aplikasi: kelas `paper`, selalu putih, tabel bergaris, hampir tanpa warna, dan muat satu halaman A4. Jangan diberi kotak berwarna atau sudut bulat.
40. **Data Backstage hanya pembanding**, bukan uang masuk, jadi impornya tidak pernah menulis kas. File dibaca di browser dan tidak disimpan. Username disimpan apa adanya di `backstage_results`, lalu dikelompokkan saat dibaca (`groupBackstage`): akun agensi, host luar, dan belum dikenal. Yang mirip tidak digabung otomatis. Baris yang tidak terbaca dilewati dan dilaporkan, bukan ditebak.
41. **Halaman Kas dipisah**: `/cash` (semua), `/cash/income`, `/cash/expense`, dan `/cash/backstage`. Masing-masing punya komponen halaman dan `error.tsx` sendiri, jadi satu halaman rusak tidak ikut merusak yang lain. Data bersama diambil `loadCash()`, saringannya `buildCashView()`. Pencarian dan saringan bukti hanya mengubah daftar, bukan grafiknya. Keuangan memakai pola yang sama (`/finance/ledger`, `/finance/profit`, dan seterusnya): semuanya wajib lewat `openFinance()` atau `loadFinancePage()` karena hak akses owner diperiksa di sana.
42. **Kelompok uang keluar** dihitung dari pengaturan kategori (`expenseGroup`), bukan dari namanya: kantor, gaji (rahasia dan masuk laba rugi), dan di luar biaya (tidak masuk laba rugi).
43. **Isi nota** (`items`) hanya keterangan. Saldo dan laba rugi tetap memakai nominal kasnya. Total barang tidak boleh melebihi nominal saat disimpan.
44. **Keuangan adalah laporan, Kas adalah catatan.** Ringkasan, Laba rugi, Pendapatan (`/finance/income`), dan Biaya (`/finance/expense`) memakai periode bebas (`src/domain/period.ts`, paling lama 366 hari) dengan data dari `loadSummary()`, dan pilihannya di URL. Laporan hanya menghitung kategori yang masuk laba rugi, jadi totalnya harus sama dengan Laba rugi. Daftar transaksi hanya muncul setelah satu baris laporan dipilih. "Gaji dan komisi" adalah kelompok `salary` dari `expenseGroup`. Hasil per host (`/finance/hosts`) tetap per bulan, dan omzetnya perkiraan (USD dikali kurs). Catatan yang meragukan (asal kosong, jenis tidak cocok, mungkin dobel, nominal kosong) dihitung `checkCash()` di `src/domain/cash-check.ts`. Ringkasan hanya menampilkan jumlahnya, dan perbaikannya di Kas lewat `?check=`.

---

## 5. Keamanan & Hak Akses

**Hak akses ditegakkan di database, bukan dengan menyembunyikan menu.**

Peran tim ada empat. Aturannya ditulis di `src/domain/access.ts` dan RLS, jadi ubah keduanya bersamaan. Halaman dan aksi memakai `requireAccess()`.

- **Talent Manager** sama seperti Manager, tanpa kas dan rekening.
- **Tim Produksi** hanya membaca absensi dan jadwal host. Koin, USD, akun, laporan, dan kas tertutup.
- **Owner** membuat akun di `/settings/access`. `createAdminClient()` hanya untuk itu, setelah memeriksa perannya owner.

| Data | Owner | Manager |
| :--- | :---: | :---: |
| Sesi, host, akun | Baca, tambah, ubah | Baca, tambah, ubah |
| Kas biasa dan foto notanya | Baca, tambah, ubah | Baca, tambah, ubah |
| Kas kategori sensitif (gaji) dan foto notanya | Baca, tambah, ubah | **Tidak ada akses** |
| Hasil pemeriksaan sesi | Baca, ubah | Baca |
| Laporan host dan fotonya | Baca, setujui, tolak | Baca, setujui, tolak |
| Absensi host, koreksi, dan jadwalnya | Baca, ubah | Baca, ubah |
| Absensi dan jadwal karyawan, mesin, PIN | Baca, ubah | **Tidak ada akses**, kecuali membaca PIN host |
| Kurs, nama rekening | Baca, ubah | Baca |
| Saldo, transfer, laba/rugi, piutang, hutang, kasbon, gaji, karyawan, investor, host luar, sub agent, tutup buku | Baca, ubah | **Tidak ada akses** |
| Pengguna, kategori | Baca, ubah | Baca kategori yang tidak sensitif |
| Audit log | Baca | **Tidak ada akses**, karena isinya bisa memuat gaji |

- **RLS aktif di setiap tabel**, dimulai dari tolak semua. Setiap policy memeriksa `agency_id` dan peran. Pengguna tidak boleh mengubah peran atau agensinya sendiri.
- **Host bukan anggota.** Login host ada di `host_logins`, jangan pernah dimasukkan ke `members`, karena `my_agencies()` membuka data agensi ke semua anggota. Host hanya membaca laporannya sendiri, dan menulis lewat `submit_live_report()`. Di kode, host memakai `getHostViewer()`, bukan `getViewer()`.
- **`agency_id` dari browser tidak dipercaya.** Database memeriksanya dengan keanggotaan pengguna, termasuk di dalam function, cache, dan file di Storage.
- **Owner hanya berkuasa di agensinya sendiri.** Tidak ada peran di aplikasi yang bisa melihat semua agensi. Agensi baru dibuat developer lewat SQL, lihat `docs/RUNBOOK.md`.
- **Sensitif ditentukan `is_sensitive`**, bukan dengan mencari kata "gaji" di nama kategori.
- **Tidak ada jalan samping**: view, function, total, ekspor, dan pesan error ikut aturan yang sama. View memakai `security_invoker = true`. Function `security definer` harus punya alasan tertulis, `search_path` tetap, dan pemeriksaan peran sendiri.
- **Secret key Supabase** hanya untuk script impor dan tugas admin di server. Jangan pakai untuk melayani halaman, dan jangan diberi awalan `NEXT_PUBLIC_`.
- **Sesi login disimpan di cookie HttpOnly.** Browser tidak menghubungi Supabase langsung, dan `src/proxy.ts` bukan penjaga data.
- **Webhook absensi** adalah satu-satunya alamat tanpa login yang bisa menulis data. Pemeriksaannya di `receive_attendance_scans()`: kunci rahasia di alamat dan Cloud ID. `FINGERSPOT_API_TOKEN` hanya ada di server.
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
- **Route ekspor** memanggil `getViewer()` dan membaca lewat `src/data/queries.ts`, supaya isinya mengikuti hak akses. Total kas tidak ditulis untuk manager.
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
- **RLS**, dengan login sebagai owner, manager, pengguna nonaktif, dan owner agensi lain. Coba baca, tambah, ubah, dan hapus. Data palsu selalu berisi minimal dua agensi. Jalankan ulang setiap policy berubah.
- **Impor**, dengan data palsu di `scripts/import/import.test.ts`. Setelah mengubah script impor, jalankan juga `npm run db:import` dengan file asli. Hasilnya harus `HASIL: semua cocok`. Laporannya hanya menyebut kode, jangan menambahkan nama host.

---

## 9. Di Luar Cakupan

Jangan dikerjakan tanpa persetujuan tertulis: jadwal booth, LMS, sinkronisasi otomatis TikTok, aplikasi mobile, landing page, pendaftaran umum, dan halaman pindah agensi.

Login host sudah disetujui owner, sebatas mengirim dan melihat laporannya sendiri. Menambah hal lain ke halaman host butuh persetujuan baru.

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
