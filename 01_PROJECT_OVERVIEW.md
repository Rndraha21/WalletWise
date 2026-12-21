# DOCUMENT 1 - PROJECT OVERVIEW

## 1. Ringkasan Eksekutif

**Wallet Wise** adalah aplikasi pelacak keuangan personal berbasis Android yang dikemas dengan React, TypeScript, Vite, dan Apache Cordova. Aplikasi saat ini juga dapat dijalankan sebagai aplikasi web melalui Chromium dan WebView.

Wallet Wise membantu pengguna mencatat pemasukan, pengeluaran, dan transfer antar dompet; mengelompokkan transaksi berdasarkan kategori; memantau saldo dompet; menyusun budget bulanan; mengelola utang serta cicilan; memindai struk atau bukti transfer; mengekspor laporan PDF; dan menerima pengingat harian.

Versi aplikasi Android yang terkonfigurasi adalah **2.0.8** dengan `android-versionCode` **20008**. Proses distribusi telah mendukung build APK release, hosting APK, manifest pembaruan, dan pemeriksaan pembaruan melalui landing page.

## 2. Masalah dan Solusi

### Masalah yang tercantum sebagai implikasi fitur

Proses pencatatan keuangan manual dapat menyulitkan pengguna dalam:

- Mengetahui saldo gabungan dan saldo per dompet.
- Memisahkan pemasukan, pengeluaran, dan transfer antar dompet.
- Melacak penggunaan budget dalam satu bulan.
- Mengatur cicilan, biaya, denda, dan sisa kewajiban utang.
- Memasukkan detail struk secara manual.
- Menyimpan riwayat transaksi lokal dengan cepat dan dapat diedit kembali.

Project tidak menyediakan studi pengguna, riset pasar, atau metrik baseline. Karena itu, permasalahan di atas dibingkai sebagai **kebutuhan yang diimplementasikan oleh fitur**, bukan klaim bahwa riset lapangan telah membuktikannya.

### Solusi

Wallet Wise menyediakan satu aplikasi dengan navigasi mobile untuk menghubungkan pencatatan transaksi, dompet, budget, utang, laporan, dan pengingat. Sebagian besar data disimpan secara lokal melalui SQLite pada Android, sementara fitur scan struk memerlukan Cloudflare Worker dan API Gemini.

| Masalah | Solusi Implementasi | Dampak yang Diharapkan |
|---|---|---|
| Saldo dan arus kas tersebar | Halaman beranda dan ringkasan dompet | Pengguna melihat total saldo serta pemasukan dan pengeluaran |
| Pencatatan transaksi lambat | Form pemasukan/pengeluaran/transfer dan scan struk | Pengisian dapat dipercepat |
| Budget sulit dipantau | Budget bulanan dengan batas total dan batas kategori | Pengguna dapat melihat persentase penggunaan dan sisa budget |
| Utang/cicilan rumit | Jadwal cicilan, pembayaran, biaya, dan denda | Pengguna dapat memantau saldo kewajiban |
| Riwayat sulit dibaca | Filter, pencarian, grouping harian, dan ekspor PDF | Riwayat lebih mudah ditinjau |

## 3. Target Pengguna

Target utama yang dapat disimpulkan dari implementasi adalah individu yang ingin mencatat keuangan pribadi atau rumah tangga secara mandiri. Pengguna Android menjadi target distribusi utama. Bukti yang mendukung adalah fitur dompet tunai/bank/e-wallet, pencatatan transaksi harian, budget, dan integrasi APK Android.

Detail demografi, tingkat pendapatan, lokasi pengguna, dan segmentasi pasar **tidak ditemukan dalam project**.

## 4. Nilai Utama

1. **Offline-first untuk data keuangan:** transaksi, dompet, budget, utang, profil, dan kategori disimpan di SQLite lokal atau localStorage fallback.
2. **Lintas modul:** saldo dompet, riwayat transaksi, transfer, utang, dan budget saling menggunakan data yang sama.
3. **Otomasi input:** scan struk dapat mengisi nominal, item, kategori, tanggal, dan detail transfer secara bertahap.
4. **Paket Android lengkap:** sistem bar, widget beranda, notifikasi harian, SQLite, pembaruan APK, dan fallback browser.
5. **Pelaporan:** transaksi dapat difilter dan diekspor menjadi PDF.

## 5. Status Implementasi

### Sudah diimplementasikan

- Onboarding profil dan quick tour.
- CRUD dompet dengan saldo awal.
- Pemasukan, pengeluaran, transfer antar dompet, dan detail item struk.
- Scan struk/bukti transfer melalui worker.
- Filter dan pencarian transaksi.
- Ekspor PDF.
- Budget bulanan dengan batas kategori.
- Utang, cicilan, pembayaran, biaya, denda, dan grafik sisa utang.
- Tema aplikasi.
- Pengingat harian.
- Widget Android.
- Pemeriksaan pembaruan APK.

### Belum dapat disimpulkan sebagai fitur

- Sinkronisasi akun lintas perangkat.
- Login cloud atau otorisasi pengguna.
- Dashboard lintas pengguna.
- Pengujian aplikasi utama yang lengkap.
- Deployment ke Google Play Store.

## 6. Faktor Penilaian Produk

### Keunggulan

- Data utama tersedia di perangkat, bukan pada server.
- UI mobile menyesuaikan keyboard dan bottom navigation.
- Pembaruan aplikasi memiliki mekanisme manifest dan cache pengecekan.
- Arsitektur modul mudah dipetakan melalui folder `db`, `pages`, `section`, `components`, dan `utils`.

### Keterbatasan

- Tidak ada autentikasi cloud atau sinkronisasi.
- Pindah/perubahan perangkat dapat memengaruhi data lokal.
- Scan struk bergantung pada internet dan Cloudflare/Gemini.
- Laporan test aplikasi utama masih terbatas.
- Firebase terpasang sebagai plugin, tetapi penggunaan analytics di source React tidak ditemukan.

## 7. Kesimpulan

Wallet Wise merupakan aplikasi keuangan personal yang sudah cukup utuh sebagai produk Android lokal. Project ini memberi perhatian besar pada pencatatan transaksi, pengelolaan saldo, budget, utang, integrasi perangkat, dan distribusi APK. Kualitas teknis dan pengalaman pengguna dapat ditingkatkan terutama melalui pengujian otomatis, sinkronisasi cadangan, dan hardening keamanan.
