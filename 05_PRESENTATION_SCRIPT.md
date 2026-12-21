# DOCUMENT 5 - PRESENTATION SCRIPT

## Pembukaan

Selamat pagi/siang/sore semuanya. Pada presentasi ini, saya akan menjelaskan aplikasi **Wallet Wise**, sebuah aplikasi pelacak keuangan personal untuk pengguna Android.

Wallet Wise dibuat untuk membantu pencatatan pemasukan, pengeluaran, transfer antar dompet, budget bulanan, cicilan utang, serta pemantauan saldo dalam satu aplikasi. Versi yang terkonfigurasi saat ini adalah 2.0.8.

## 1. Latar Belakang dan Masalah

Dalam pengelolaan keuangan pribadi, transaksi biasanya tersebar di beberapa sumber, misalnya uang tunai, rekening bank, dan e-wallet. Tanpa pencatatan yang terstruktur, pengguna perlu menghitung ulang saldo dan mencocokkan pengeluaran dengan budget secara manual.

Wallet Wise mencoba menyederhanakan proses tersebut. Pengguna mencatat transaksi, memilih dompet, dan memilih kategori. Setelah data tersimpan, aplikasi memperbarui ringkasan saldo, transaksi, dompet, dan budget.

Project ini belum menyediakan data riset pengguna atau survei. Jadi, latar belakang ini merupakan kebutuhan yang dapat dilihat dari implementasi aplikasi, bukan klaim hasil riset lapangan.

## 2. Solusi yang Ditawarkan

Solusi utama Wallet Wise adalah satu aplikasi yang menghubungkan seluruh aktivitas keuangan.

Pertama, pengguna memiliki dompet sebagai sumber dana. Kedua, setiap transaksi dicatat sebagai pemasukan, pengeluaran, atau transfer. Ketiga, budget menghitung pengeluaran bulanan dan per kategori. Keempat, modul utang menghitung cicilan, pembayaran, biaya, denda, dan sisa kewajiban. Kelima, pengguna dapat meninjau data dan mengekspor laporan PDF.

Sebagian besar data disimpan secara lokal pada SQLite Android. Browser memiliki fallback localStorage jika plugin SQLite tidak tersedia.

## 3. Target Pengguna

Target utama aplikasi adalah individu pengguna Android yang mengelola keuangan personal. Kelompok pengguna yang relevan adalah pengguna dengan beberapa dompet, pengguna yang membuat budget bulanan, serta pengguna yang memiliki cicilan atau utang.

Informasi usia, lokasi, pendapatan, dan jumlah pengguna aktual belum tersedia dalam project.

## 4. Teknologi

Bagian antarmuka dibangun menggunakan React 19 dan TypeScript. Vite digunakan sebagai development server dan build tool, sedangkan React Router menggunakan HashRouter agar route dapat berjalan pada Cordova.

Untuk distribusi Android, web app dibungkus oleh Apache Cordova. Penyimpanan utama menggunakan plugin cordova-sqlite-storage dengan nama database walletwise.db.

Untuk scan struk, aplikasi mengompres gambar lalu mengirimnya ke Cloudflare Worker. Worker meneruskan permintaan ke Google Gemini API, kemudian mengembalikan JSON yang berisi data struk atau bukti transfer.

PDF dibuat langsung dari aplikasi menggunakan jsPDF dan jspdf-autotable. Aplikasi juga memiliki plugin khusus untuk widget Android, notifikasi lokal, dan sistem bar.

## 5. Arsitektur Aplikasi

Secara umum, pengguna berinteraksi dengan halaman React. Halaman memanggil modul database untuk membaca atau menyimpan data. Modul database menggunakan SQLite pada Android dan localStorage pada browser.

Untuk fitur scan, alurnya berbeda. Gambar dikompres dan dikirim ke Cloudflare Worker. Worker memanggil Gemini API dan mengirim hasil terstruktur kembali ke aplikasi.

Tidak ada backend pengguna atau autentikasi cloud pada project ini. Semua data utama masih berada pada perangkat.

## 6. Alur Penggunaan

Saat pertama membuka aplikasi, pengguna mengisi nama dan avatar pada onboarding, kemudian menjalankan quick tour.

Setelah masuk ke beranda, pengguna dapat melihat total saldo, pemasukan, pengeluaran, dan transaksi terbaru. Melalui bottom navigation, pengguna dapat membuka halaman transaksi, budget, dompet, dan utang.

Untuk mencatat transaksi, pengguna memilih tipe pemasukan, pengeluaran, atau transfer. Untuk pemasukan dan pengeluaran, pengguna memilih dompet dan kategori. Untuk transfer, pengguna memilih dompet sumber dan dompet tujuan.

Data lalu disimpan ke SQLite atau localStorage. Ringkasan di halaman lain dihitung ulang berdasarkan data transaksi tersebut.

## 7. Fitur Scan Struk

Fitur scan dibuat untuk mempercepat pencatatan. Pengguna memilih foto struk atau bukti transfer. Aplikasi memperkecil gambar maksimal 1600 piksel dan mengirimnya sebagai JPEG base64.

Cloudflare Worker memproses dokumen menggunakan Gemini. Untuk struk belanja, hasilnya berupa daftar item beserta harga. Untuk bukti transfer, hasilnya berupa nominal transfer, biaya admin, pengirim, dan penerima.

Pengguna tetap dapat mengoreksi hasil sebelum menyimpan. Fitur ini memerlukan internet dan dapat mengalami timeout atau layanan yang sedang sibuk.

## 8. Budget dan Utang

Pada halaman budget, pengguna memilih bulan dan memasukkan batas total serta batas per kategori. Aplikasi menghitung pengeluaran transaksi pada bulan tersebut, lalu menampilkan persentase penggunaan dan sisa budget.

Pada halaman utang, aplikasi mengelola data utang, jadwal cicilan, biaya awal, denda, dan pembayaran. Setiap pembayaran dapat dialokasikan ke cicilan berdasarkan urutan jatuh tempo.

## 9. Build dan Distribusi

Proses build web dimulai dari `npm run build`. Script menjalankan TypeScript build dan Vite build, lalu output ditempatkan ke `myApp/www`.

Versi aplikasi dibaca dari `myApp/config.xml`. Dengan cara ini, nama versi dan Android version code pada bundle disamakan dengan versi APK.

Setelah itu, aplikasinya dibangun sebagai APK release menggunakan Cordova. APK kemudian disalin ke landing page. Landing page menghasilkan manifest `latest.json` dari nama dan metadata APK, lalu aplikasi lama dapat mengecek pembaruan.

Saat ini belum ada bukti CI/CD deployment atau distribusi melalui Google Play Store. Distribusi yang terlihat adalah build manual serta landing page yang dideploy ke Vercel.

## 10. Tantangan dan Hasil Evaluasi

Salah satu tantangan teknis adalah integrasi data antara React, SQLite, localStorage, widget Android, notifikasi, dan pembaruan APK. Project menangani ini dengan modul database dan plugin platform masing-masing.

Untuk kategori kustom, project memiliki mekanisme migrasi dari localStorage ke SQLite agar data lama tidak hilang.

Validasi build berhasil dijalankan. Namun, lint belum sepenuhnya bersih. Lima error dan satu warning ditemukan pada beberapa komponen dan hook. Jadi, quality gate belum dapat dinyatakan sempurna.

Test aplikasi utama juga belum ditemukan. Worker memiliki test placeholder yang masih bertema Hello World dan belum menguji endpoint scan.

## 11. Nilai dan Dampak

Nilai utama Wallet Wise adalah menyatukan pencatatan, ringkasan, budget, dan utang dalam satu aplikasi lokal.

Efisiensi yang ditawarkan adalah pengurangan pencatatan manual dan pemrosesan ulang. Dampaknya terhadap pengguna belum dapat dinilai secara kuantitatif karena belum ada data waktu hemat, jumlah pengguna, atau hasil pengujian lapangan.

## 12. Keterbatasan

Aplikasi belum memiliki sinkronisasi lintas perangkat, autentikasi cloud, backup dan restore, atau enkripsi database yang dikonfigurasi secara eksplisit.

Fitur scan bergantung pada koneksi dan layanan eksternal. Laporan pengujian otomatis juga belum lengkap. Firebase analytics terpasang pada project Cordova, tetapi pemanggilan analytics dari source React tidak ditemukan.

## 13. Pengembangan Selanjutnya

Prioritas berikutnya adalah:

1. Menambahkan pengujian unit, integration, dan end-to-end.
2. Memperbaiki error lint yang sudah diketahui.
3. Menambahkan backup dan restore data lokal.
4. Melakukan hardening keamanan dan review izin Cordova.
5. Menambahkan sinkronisasi cloud dan autentikasi bila memang dibutuhkan.
6. Menguji performa dengan jumlah transaksi besar.
7. Menjalankan distribusi melalui store atau internal testing yang formal.

## Penutup

Kesimpulannya, Wallet Wise adalah aplikasi Android local-first yang sudah mengintegrasikan pencatatan transaksi, dompet, budget, utang, scan struk, PDF, widget, pengingat, dan pembaruan APK.

Aplikasi sudah memiliki alur end-to-end yang jelas dan struktur project yang terpisah berdasarkan modul. Namun, sebelum dinyatakan production-ready secara menyeluruh, project perlu meningkatkan pengujian otomatis, kualitas lint, backup data, keamanan, dan dokumentasi hasil pengguna.
