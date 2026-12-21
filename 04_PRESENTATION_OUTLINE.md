# DOCUMENT 4 - PRESENTATION OUTLINE

## Slide 1 - Project Introduction

**Key message:** Wallet Wise adalah aplikasi Android untuk pencatatan dan pemantauan keuangan personal.

**Main content:**
- Nama: Wallet Wise
- Platform: Android melalui Cordova
- Versi: 2.0.8
- Stack: React, TypeScript, Vite, SQLite

**Visual recommendation:** Screenshot beranda dan logo aplikasi.

**Speaker notes:** 
Wallet Wise membantu pengguna mencatat pemasukan, pengeluaran, transfer, budget, dan utang dalam satu aplikasi mobile. Data utama disimpan di perangkat sehingga penggunaan utama tidak memerlukan backend pengguna.

## Slide 2 - Background

**Key message:** Pencatatan keuangan manual membutuhkan ringkasan yang mudah dan konsisten.

**Main content:**
- Banyak jenis dompet dan transaksi
- Kebutuhan melihat saldo terkini
- Kebutuhan mengelola budget dan cicilan
- Riwayat perlu dapat ditinjau kembali

**Visual recommendation:** Ilustrasi alur pencatatan manual menjadi ringkasan digital.

**Speaker notes:**
Latar belakang disimpulkan dari fitur yang tersedia. Project tidak menyediakan riset lapangan, sehingga latar belakang ini tidak disajikan sebagai hasil survei.

## Slide 3 - Problem Statement

**Key message:** Pengguna perlu satu tempat untuk mencatat, menghitung, dan meninjau data keuangan.

**Main content:**
- Saldo tersebar pada beberapa dompet
- Transaksi perlu dikategorikan
- Budget perlu pemantauan berkala
- Utang memiliki cicilan dan denda

**Visual recommendation:** Empat kartu masalah.

**Speaker notes:**
Fokus masalah aplikasi adalah penyederhanaan pencatatan dan ringkasan, bukan perencanaan investasi atau layanan perbankan.

## Slide 4 - Proposed Solution

**Key message:** Input sederhana menghasilkan ringkasan yang terhubung antar modul.

**Main content:**
- Satu form transaksi
- Kalkulasi dompet otomatis
- Budget per bulan
- Utang dan cicilan terintegrasi
- PDF dan pengingat

**Visual recommendation:** Diagram Problem → Solution → Implementation → Impact.

**Speaker notes:**
Setiap transaksi menjadi sumber data untuk beranda, riwayat, dompet, dan indikator budget. Modul utang juga mencatat transaksi khusus untuk gerakan pencairan dan pembayaran.

## Slide 5 - Target Users

**Key message:** Ditujukan untuk pengguna Android yang mengelola keuangan personal secara mandiri.

**Main content:**
- Pengguna tunggal
- Pengguna dengan beberapa dompet
- Pengguna yang membuat budget
- Pengguna yang memiliki cicilan atau utang

**Visual recommendation:** Persona singkat atau ikon pengguna.

**Speaker notes:**
Segmentasi di atas bersumber dari fitur. Data demografi atau jumlah pengguna aktual belum tersedia.

## Slide 6 - Key Features

**Key message:** Wallet Wise mencakup pencatatan sampai pelaporan.

**Main content:**
- Transaksi dan transfer
- Dompet
- Scan struk
- Budget
- Utang
- PDF
- Pengingat dan widget

**Visual recommendation:** Composite screenshot lima halaman utama.

**Speaker notes:**
Tekankan bahwa fitur utamanya terintegrasi. Contohnya, transfer antar dompet tidak dihitung sebagai pemasukan atau pengeluaran.

## Slide 7 - Technology Stack

**Key message:** React + TypeScript membentuk UI; Cordova membungkusnya menjadi Android; SQLite menyimpan data.

**Main content:**
- React 19
- TypeScript
- Vite
- Cordova
- SQLite
- Cloudflare Worker + Gemini
- jsPDF

**Visual recommendation:** Diagram technology stack berlapis.

**Speaker notes:**
Teknologi dipilih untuk membangun aplikasi mobile dengan source web yang dapat juga berjalan pada browser. Worker hanya digunakan untuk pemrosesan scan struk.

## Slide 8 - System Architecture

**Key message:** Sistem utama bersifat local-first, dengan satu layanan eksternal untuk scan.

**Main content:**
- UI React
- DB abstraction
- SQLite/localStorage
- Worker receipt scan
- Android plugins

**Visual recommendation:** Diagram dari [DOCUMENT 2](02_TECHNICAL_DOCUMENTATION.md).

**Speaker notes:**
Tidak ada backend database pengguna. Aplikasi berkomunikasi langsung dengan plugin dan SQLite lokal; worker digunakan hanya untuk fitur OCR/ekstraksi struk.

## Slide 9 - Development Process

**Key message:** Pengembangan dilakukan dengan TypeScript modular dan source yang dapat dibangun untuk web maupun APK.

**Main content:**
- Setup `npm`
- Implementasi halaman dan database
- Integrasi plugin Cordova
- Build web
- Build Android
- Verifikasi

**Visual recommendation:** Timeline fase pengembangan.

**Speaker notes:**
Proyek dipisahkan menurut halaman, domain, komponen, hook, database, dan utilitas untuk memudahkan integrasi fitur.

## Slide 10 - Build Process

**Key message:** Versi bundle dibaca dari konfigurasi Cordova agar selaras dengan APK.

**Main content:**
- `npm run dev`
- `npm run build`
- `tsc -b`
- Vite build ke `myApp/www`
- Cordova build Android release

**Visual recommendation:** Console screenshot atau diagram build.

**Speaker notes:**
Penting bahwa build web mengosongkan dan mengisi `myApp/www`, sehingga artifact web langsung menjadi aset aplikasi Cordova.

## Slide 11 - Deployment & Distribution

**Key message:** Update didistribusikan melalui landing page dan APK HTTPS.

**Main content:**
- Build dan versi APK
- Salin APK ke landing page
- Generate `latest.json`
- Deploy Vercel
- Aplikasi mengecek manifest

**Visual recommendation:** Pipeline source → Cordova → APK → landing page → pengguna.

**Speaker notes:**
Belum ada bukti CI/CD atau distribusi Play Store. Distribusi saat ini merupakan distribusi manual melalui landing page dan APK.

## Slide 12 - Application Demonstration

**Key message:** Pengguna dapat menambah transaksi dalam beberapa langkah.

**Main content:**
- Pilih tambah transaksi
- Pilih tipe
- Pilih dompet dan kategori
- Isi nominal/detail
- Simpan
- Lihat ringkasan

**Visual recommendation:** Rekaman atau screenshot alur tambah transaksi.

**Speaker notes:**
Gunakan satu transaksi contoh. Jika menggunakan foto struk, tunjukkan bahwa hasil scan dapat dikoreksi sebelum disimpan.

## Slide 13 - User Flow

**Key message:** Dari masuk aplikasi hingga transaksi tersimpan, alur data tetap lokal.

**Main content:**
- Onboarding
- Beranda
- Navigasi
- Form
- SQLite/localStorage
- Hasil

**Visual recommendation:** Flowchart dari DOCUMENT 3.

**Speaker notes:**
Jelaskan bahwa cache digunakan untuk respons cepat sementara, tetapi data utama berasal dari database atau fallback browser.

## Slide 14 - Challenges & Solutions

**Key message:** Tantangan utama adalah integrasi Android, visibilitas versi, dan kualitas lint.

**Main content:**
- Migrasi kategori ke SQLite
- Plugin sistem dan notifikasi
- Sinkronisasi widget
- Pembaruan APK
- Lint masih memerlukan perbaikan

**Visual recommendation:** Tabel masalah → solusi → status.

**Speaker notes:**
Sampaikan faktanya secara terbatas. Riwayat debugging tidak tersedia, jadi jangan mengarang proses penyelesaian yang tidak tercatat.

## Slide 15 - Project Value & Impact

**Key message:** Nilai utamanya adalah konsolidasi pencatatan dan ringkasan keuangan personal.

**Main content:**
- Lebih cepat mencatat
- Lebih mudah memantau
- Lebih terintegrasi
- Lebih mudah dilaporkan
- Nilai dampak kuantitatif belum tersedia

**Visual recommendation:** Empat benefit card.

**Speaker notes:**
Jangan menyebut persentase peningkatan atau jumlah penghematan kecuali ada data valid. Dampak saat ini adalah potensi nilai bagi pengguna.

## Slide 16 - Limitations & Future Development

**Key message:** Pengembangan berikutnya perlu berfokus pada kualitas, keamanan, dan sinkronisasi.

**Main content:**
- Tambah backup/restore
- Sinkronisasi lintas perangkat
- Enkripsi dan autentikasi lokal
- Lengkapi pengujian otomatis
- Perbaiki lint dan bundle size
- Tinjau store compliance

**Visual recommendation:** Prioritas roadmap 0-3 bulan dan 3-12 bulan.

**Speaker notes:**
Urutkan prioritas tinggi pada pengujian, backup, dan hardening. Sinkronisasi cloud sebaiknya dijalankan setelah model data dan autentikasi jelas.

## Slide 17 - Conclusion

**Key message:** Wallet Wise adalah produk local-first yang sudah mengintegrasikan pencatatan, budget, utang, dan distribusi Android.

**Main content:**
- Masalah jelas
- Implementasi terstruktur
- Fitur utama lengkap
- Kualitas masih dapat ditingkatkan
- Distribusi APK sudah didokumentasikan

**Visual recommendation:** Ringkasan satu layar dan screenshot aplikasi.

**Speaker notes:**
Akhiri dengan menyampaikan bahwa project telah valid sebagai aplikasi Android fitur lengkap, tetapi belum terbukti production-ready melalui pengujian dan data pengguna.
