# DOCUMENT 2 - TECHNICAL DOCUMENTATION

## 1. Ruang Lingkup

Dokumen ini menjelaskan implementasi yang ditemukan pada source code dan konfigurasi. Project lain di workspace, seperti worker, landing page, dan build Cordova, dijelaskan sebagai komponen ekosistem yang terbukti terhubung dengan aplikasi utama.

## 2. Struktur Project

```text
WalletWise/
├── src/
│   ├── App.tsx                 # Routing utama
│   ├── main.tsx                # Bootstrap, database, layanan platform
│   ├── layouts/                # Layout navigasi mobile
│   ├── pages/                  # Halaman fitur
│   ├── components/             # Komponen lintas halaman
│   ├── section/                # Komponen menurut domain UI
│   ├── hooks/                  # Lifecycle dan guard navigasi
│   ├── db/                     # SQLite, localStorage fallback, data model
│   └── utils/                  # Format, cache, reminder, widget, scan, PDF
├── public/                     # Asset statis
├── cordova-plugins/            # Plugin Android lokal
├── package.json                # Script dan dependency web
└── vite.config.ts              # Build web dan definisi versi
```

## 3. Technology Stack

| Teknologi | Fungsi Aktual | Kontribusi dalam Project |
|---|---|---|
| React 19 | UI library | Membentuk halaman, form, dan komponen interaktif |
| TypeScript 6 | Penulisan tipe | Membatasi model transaksi, dompet, budget, dan utang |
| Vite 8 | Development/build tool | Menjalankan dev server, membangun asset, menyisipkan base `./` untuk WebView |
| React Router 7 | Navigasi SPA | Menggunakan `HashRouter` agar route cocok untuk Cordova |
| Tailwind CSS 4 | Styling | Utility class dan tema CSS |
| Apache Cordova 15 | Mobile wrapper | Mengemas web app sebagai APK Android |
| cordova-sqlite-storage | Database lokal | Menyimpan data utama pada SQLite Android |
| jsPDF + jspdf-autotable | Ekspor PDF | Membuat laporan transaksi |
| Heroicons dan Lucide | Icon library | Membentuk ikon navigasi dan aksi |
| Cloudflare Workers | API scan | Menerima gambar dan meneruskannya ke Gemini |
| Google Gemini API | OCR/AI ekstraksi | Mengekstrak struk dan bukti transfer |
| Firebase Cordova plugins | Analytics plugin terpasang | Belum ada penggunaan API analytics pada source aplikasi |
| Vercel landing page | Distribusi update | Menyimpan manifest dan APK, juga host demo |

## 4. Arsitektur Sistem

```mermaid
flowchart TD
    U[Pengguna Android] --> UI[React + TypeScript UI]
    UI --> ROUTER[HashRouter]
    ROUTER --> PAGES[Pages & Components]
    PAGES --> CACHE[Data Cache + localStorage]
    PAGES --> DB[SQLite Access Module]
    DB --> SQLITE[(walletwise.db)]

    PAGES --> SCAN[Receipt Scan Client]
    SCAN -->|Gambar base64| W[Cloudflare Worker]
    W --> GEMINI[Google Gemini API]
    GEMINI --> W
    W -->|JSON hasil ekstraksi| SCAN

    PAGES --> PDF[jsPDF]
    PAGES --> REMINDER[Local Notifications Plugin]
    PAGES --> WIDGET[Custom Android Widget Plugin]
    PAGES --> UPDATE[Update Manifest]
    UPDATE --> LANDING[Landing Page / Manifest]
```

Arsitektur utamanya adalah **client-mobile dengan penyimpanan lokal**. Tidak ada REST API internal atau backend pengguna. Cloudflare Worker hanya melayani pemrosesan gambar struk. Pembaruan diperoleh dari landing page statis.

## 5. Database dan Model Data

Database SQLite bernama `walletwise.db`.

### Tabel utama

| Tabel | Tujuan |
|---|---|
| `wallets` | Nama, tipe, saldo awal, pemilik akun, dan nomor akun |
| `transactions` | Judul, tipe, nilai, kategori, dompet, catatan, tanggal |
| `transaction_items` | Item baris struk dengan qty, harga, dan subtotal |
| `custom_categories` | Kategori pemasukan/pengeluaran buatan pengguna |
| `custom_categories_migrations` | Penanda migrasi kategori dari localStorage |
| `monthly_budgets` | Batas budget per bulan |
| `budget_category_limits` | Batas budget per kategori dalam satu bulan |
| `debts` | Utang, pemberi pinjaman, jatuh tempo, dan kebijakan denda |
| `debt_installments` | Cicilan beserta urutan, jatuh tempo, dan nominal |
| `debt_fees` | Biaya awal atau denda utang |
| `user_profile` | Nama dan avatar pengguna |

### Relasi inti

```mermaid
erDiagram
    WALLETS ||--o{ TRANSACTIONS : memiliki
    TRANSACTIONS ||--o{ TRANSACTION_ITEMS : memiliki
    DEBTS ||--o{ DEBT_INSTALLMENTS : memiliki
    DEBTS ||--o{ DEBT_FEES : memiliki
    DEBTS ||--o{ TRANSACTIONS : direpresentasikan
    MONTHLY_BUDGETS ||--o{ BUDGET_CATEGORY_LIMITS : memiliki
```

### Penyimpanan fallback

Saat `sqlitePlugin` tidak tersedia, sebagian besar modul menggunakan `localStorage`. Pola ini mendukung pengujian browser dan menjalankan demo web, tetapi bersifat berbasis browser dan tidak memiliki sinkronisasi atau keamanan database perangkat.

## 6. Modul dan Fitur Utama

### Onboarding dan profil

- Meminta nama profil.
- Mendukung avatar yang dikompres menjadi data URL.
- Menandai onboarding selesai di localStorage.
- Menampilkan quick tour beranda.

### Dompet

- Tipe: tunai, bank, e-wallet.
- Menyimpan saldo awal serta nama dan nomor akun.
- Saldo dihitung dari saldo awal ditambah pemasukan dikurangi pengeluaran.
- Dompet Tunai default dibuat saat database diinisialisasi.
- Dompet dengan riwayat transaksi tidak dapat dihapus.
- Dompet default Tunai tidak dapat dihapus.

### Transaksi

- Tipe pemasukan, pengeluaran, dan transfer.
- Mendukung item struk.
- Mendukung kategori bawaan dan kustom.
- Mencatat tanggal, waktu, metode pembayaran, dan catatan.
- Transfer diproses sebagai transaksi khusus agar tidak dihitung sebagai pemasukan atau pengeluaran bersih.
- Mendukung edit, hapus, dan ekspor PDF.

### Budget

- Budget ditentukan per bulan.
- Mendukung batas total dan batas per kategori.
- Mengabaikan transfer antar dompet dari penggunaan budget.
- Total limit dinaikkan otomatis bila batas kategori melebihi batas total yang dimasukkan.

### Utang

- Menyimpan cicilan, tanggal jatuh tempo, biaya awal, denda terlambat, dan pembayaran.
- Mendukung kebijakan denda tetap, harian, dan bertingkat.
- Menghitung sisa utang, pembayaran cicilan, denda estimasi, dan biaya yang dipotong.
- Menautkan transaksi ke `debtId`, `debtMovementType`, dan `debtFeeId`.

### Scan struk dan bukti transfer

- Gambar dikompres maksimum 1600 px dan dikirim sebagai JPEG base64.
- Timeout klien 55 detik.
- Worker mencoba beberapa model Gemini secara berurutan untuk status yang dapat dicoba ulang.
- Hasil dinormalisasi menjadi item struk atau nominal transfer.
- Fitur memerlukan koneksi internet.

### PDF

Ekspor PDF mencakup filter periode, tipe, kategori, dompet, saldo awal, ringkasan, dan detail transaksi.

### Pengingat harian

- Menyimpan waktu pengingat di localStorage.
- Menggunakan plugin notifikasi lokal Cordova.
- Memerlukan izin notifikasi dan, pada Android, izin alarm tepat.
- Jadwal dipulihkan saat aplikasi dibuka kembali atau Android resume.

### Widget dan pembaruan

- Plugin Android khusus mengirim ringkasan dompet ke widget.
- Widget dapat meminta rute seperti beranda, tambah transaksi, daftar dompet, detail dompet, atau dompet tertentu.
- Pemeriksaan versi dilakukan dari manifest HTTPS paling banyak sekali per 24 jam.
- Pembaruan wajib tidak dapat ditutup; pembaruan opsional dapat disnooze.

## 7. Routing

| Route | Fungsi |
|---|---|
| `/` | Beranda |
| `/transactions` | Daftar, filter, grafik, dan ekspor transaksi |
| `/add` | Tambah pemasukan/pengeluaran/transfer |
| `/receipt/:id` | Lihat, edit, atau hapus transaksi |
| `/wallets` | Daftar dompet |
| `/add-wallet` | Tambah dompet |
| `/detail/:walletId` | Detail dan edit dompet |
| `/budget` | Ringkasan budget bulanan |
| `/budget/add` | Atur budget |
| `/debts` | Daftar dan pengelolaan utang |
| `/debts/new` | Tambah utang |
| `/debts/:id/edit` | Edit utang |
| `/settings` | Profil, tema, pengingat, kategori, dan pembaruan |
| `/settings/categories` | Kelola kategori kustom |

## 8. Build Process

### Web

Script aktual:

```powershell
npm run dev
npm run build
npm run lint
npm run preview
```

Build production menjalankan:

```text
tsc -b
vite build --outDir ../myApp/www --emptyOutDir
```

`vite.config.ts` membaca `version` dan `android-versionCode` dari `../myApp/config.xml`, kemudian mendefinisikan nilai tersebut ke bundle untuk pemeriksaan pembaruan.

Base Vite adalah `"./"` agar aset relatif cocok dengan WebView Cordova.

### Android

Konfigurasi aktual terdapat pada `myApp/config.xml`:

- Aplikasi: `id.walletwise.app`
- Versi: `2.0.8`
- Android version code: `20008`
- Platform: Android
- WebView: Cordova 15
- Keystore: `wallet-wise.keystore` tercatat pada dokumentasi rilis

Perintah release yang terdokumentasi:

```powershell
cd WalletWise
npm run build

cd ..\myApp
npx cordova build android --release -- --packageType=apk
```

Artifact tersedia pada:

- APK: `platforms/android/app/build/outputs/apk/release/app-release.apk`
- AAB: `platforms/android/app/build/outputs/bundle/release/app-release.aab`

## 9. Deployment dan Distribusi

1. Tingkatkan versi pada `myApp/config.xml`.
2. Jalankan build web dan targetkan output ke `myApp/www`.
3. Build APK/AAB dengan Cordova.
4. Salin APK ke landing page pada folder `public/download`.
5. Build landing page dan demo.
6. Deploy landing page ke Vercel.
7. Pastikan manifest dan APK dapat diakses melalui HTTPS.
8. Aplikasi lama mengecek manifest dan menawarkan instalasi APK baru.

Tidak ada bukti pipeline CI/CD otomatis. Dokumentasi rilis menunjukkan push ke repository sebagai pemicu deploy Vercel, bukan pipeline CI yang dikonfigurasi di project.

## 10. Pengujian dan Kualitas

### Validasi yang dijalankan

- `npm run build`: berhasil.
- `npm run lint`: gagal dengan lima error dan satu warning.

Error lint ditemukan pada:

- `HomeQuickTour.tsx`: set state sinkron dalam effect.
- `renderCategoryIcon.tsx`: ekspor non-component.
- `TransactionAmount.tsx`: ekspor helper yang mengganggu fast refresh.

Warning ditemukan pada dependency `walletList` di `WalletCardsCarousel.tsx`.

Build menghasilkan peringatan bundle: satu chunk utama sekitar 1.008 MB.

### Pengujian yang ditemukan

Worker memiliki Vitest dan test placeholder. Test saat ini masih memeriksa "Hello World", sehingga belum memvalidasi endpoint `/scan-receipt`.

Tidak ditemukan pengujian unit/integration/E2E untuk aplikasi React utama. Tidak ditemukan konfigurasi CI test pada repository.

## 11. Keamanan dan Error Handling

### Mekanisme yang ada

- Secret Gemini tidak berada di source React; diharapkan sebagai binding Cloudflare Worker.
- Endpoint worker mendukung CORS dan membatasi image maksimal.
- Form melakukan validasi nama, nominal, tanggal, dan saldo.
- Penghapusan dompet dibatasi bila masih ada transaksi.
- Pembaruan APK hanya menerima URL HTTPS pada manifest.
- Data sensitif keuangan disimpan lokal tanpa login.

### Keterbatasan

- Tidak ada enkripsi SQLite yang dikonfigurasi secara eksplisit.
- Tidak ada autentikasi atau otorisasi aplikasi.
- Backup dan restore belum ditemukan.
- Tidak ada mekanisme sinkronisasi lintas perangkat.
- File `.env` tidak ditampilkan atau diekspos dalam analisis.
- Pengaturan `access origin="*"` membuka akses origin WebView, sehingga perlu review CSP dan allowlist untuk hardening.
