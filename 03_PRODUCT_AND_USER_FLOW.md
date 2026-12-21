# DOCUMENT 3 - PRODUCT & USER FLOW

## 1. Latar Belakang

Wallet Wise dikembangkan sebagai aplikasi pelacak pengeluaran personal untuk Android. Bukti paling kuat bahwa aplikasi menargetkan pencatatan keuangan harian adalah keberadaan modul beranda, transaksi, dompet, budget, utang, struk, PDF, dan pengingat.

Project tidak menyertakan dokumen riset masalah atau wawancara pengguna. Oleh karena itu, latar belakang berikut merupakan interpretasi berbasis implementasi, bukan klaim hasil riset lapangan.

**Asumsi:** pengguna membutuhkan cara sederhana untuk mencatat arus kas harian dan melihat keseluruhan dompet dalam satu perangkat.

## 2. Problem Statement

Pengguna perlu mencatat transaksi dari berbagai sumber pembayaran, melacak saldo, mengatur budget, dan mengontrol utang. Jika kegiatan ini dilakukan melalui catatan terpisah atau perhitungan manual, pengguna dapat kesulitan memperoleh ringkasan terkini dan membandingkan realisasi dengan rencana.

## 3. Proposed Solution

Wallet Wise menggabungkan proses pencatatan dan ringkasan keuangan dalam satu alur mobile:

**Masalah -> Masukkan data -> Olah data lokal -> Tampilkan ringkasan -> Berikan tindakan lanjutan**

1. Pengguna membuat profil.
2. Pengguna menyiapkan dompet.
3. Pengguna mencatat transaksi atau memindai struk.
4. Sistem menyimpan data ke SQLite.
5. Beranda, transaksi, budget, dan utang menghitung ulang ringkasan.
6. Pengguna dapat melihat detail, mengubah data, mengekspor PDF, atau mengatur pengingat.

## 4. Target Users

| Kelompok | Karakteristik yang Terkesan dari Fitur | Kebutuhan |
|---|---|---|
| Pengguna Android personal | Menggunakan satu perangkat untuk pencatatan keuangan | Catat cepat, lihat saldo, dan gunakan tanpa login |
| Pengguna dengan banyak dompet | Memiliki tunai, bank, dan e-wallet | Memantau saldo per dompet serta transfer internal |
| Pengguna yang berbudget | Membuat batas pengeluaran bulanan | Membandingkan pengeluaran dengan budget |
| Pengguna berutang/cicilan | Memiliki jatuh tempo dan biaya tambahan | Melacak cicilan, denda, dan sisa kewajiban |
| Pengguna yang banyak menerima struk | Ingin mempercepat pencatatan | Mengubah foto struk menjadi data transaksi |

## 5. Fitur Utama

| Fitur | Tujuan | Cara Kerja | Manfaat |
|---|---|---|---|
| Onboarding | Memperkenalkan aplikasi | Simpan nama/avatar dan jalankan quick tour | Pengguna siap mencatat |
| Beranda | Ringkasan cepat | Gabungkan saldo seluruh dompet dan transaksi terkini | Melihat kondisi keuangan saat ini |
| Dompet | Mengelompokkan rekening | Pilih tipe dan saldo awal | Mengetahui posisi setiap sumber dana |
| Transaksi | Catat arus kas | Simpan pemasukan, pengeluaran, atau transfer | Membentuk riwayat keuangan |
| Scan struk | Mempercepat input | Kompres foto lalu kirim ke worker Gemini | Mengurangi entri manual |
| Budget | Mengontrol pengeluaran | Hitung spent versus limit bulanan/kategori | Menyadarkan batas penggunaan |
| Utang | Mengelola kewajiban | Kelola cicilan, biaya, denda, dan pembayaran | Mengetahui sisa utang |
| Filter/Pencarian/PDF | Meninjau riwayat | Filter data dan buat PDF | Mempermudah pemeriksaan dan pelaporan |
| Pengingat | Meningkatkan konsistensi | Jadwalkan notifikasi lokal harian | Mengurangi lupa mencatat |
| Pembaruan | Menjaga versi aplikasi | Cek manifest dan unduh APK baru | Menyampaikan versi terbaru |

## 6. Alur Pengguna Utama

```mermaid
flowchart TD
    A[Buka aplikasi] --> B{Onboarding selesai?}
    B -- Belum --> C[Isi nama dan avatar]
    C --> D[Masuk quick tour]
    D --> E[Beranda]
    B -- Sudah --> E

    E --> F[Pilih fungsi bawah]
    F --> G[Beranda]
    F --> H[Transaksi]
    F --> I[Budget]
    F --> J[Dompet]
    F --> K[Utang]

    G --> L[Tambah transaksi]
    L --> M{Jenis}
    M --> N[Pemasukan]
    M --> O[Pengeluaran]
    M --> P[Transfer]
    N --> Q[Pilih dompet dan kategori]
    O --> Q
    P --> R[Pilih sumber dan tujuan]
    Q --> S[Isi nominal dan detail]
    R --> S
    S --> T[Simpan ke SQLite/localStorage]
    T --> U[Ringkasan dan cache diperbarui]
```

### Tahapan detail

1. **Entry point:** pengguna membuka APK atau demo browser.
2. **Onboarding:** bila belum selesai, pengguna mengisi nama dan avatar.
3. **Beranda:** melihat nama, total saldo, pemasukan, pengeluaran, dan transaksi terkini.
4. **Navigasi:** menggunakan bottom navigation untuk beranda, transaksi, budget, dompet, atau utang.
5. **Interaksi utama:** pengguna menambah transaksi dengan tipe, dompet, nominal, tanggal, kategori, dan catatan.
6. **Pemrosesan:** aplikasi menghitung saldo dan menyimpan transaksi beserta item struk bila tersedia.
7. **Hasil:** kartu saldo dan riwayat diperbarui.
8. **Penyelesaian:** pengguna dapat kembali ke beranda atau melanjutkan ke fitur lain.

## 7. Alur Scan Struk

```mermaid
sequenceDiagram
    actor Pengguna
    participant Aplikasi
    participant Worker as Cloudflare Worker
    participant Gemini as Gemini API
    participant DB as SQLite/localStorage

    Pengguna->>Aplikasi: Pilih foto struk/bukti
    Aplikasi->>Aplikasi: Kompres gambar max 1600 px
    Aplikasi->>Worker: POST image base64
    Worker->>Gemini: generateContent dengan schema
    Gemini-->>Worker: JSON hasil ekstraksi
    Worker-->>Aplikasi: Data transaksi ternormalisasi
    Aplikasi->>Aplikasi: Pengguna mengoreksi data
    Pengguna->>Aplikasi: Simpan
    Aplikasi->>DB: Simpan transaksi dan item
```

## 8. Alur Pengelolaan Budget

```mermaid
flowchart LR
    A[Pilih bulan] --> B[Ambil budget dan transaksi]
    B --> C[Hitung pengeluaran bulan]
    C --> D[Hitung penggunaan per kategori]
    D --> E[Bandingkan dengan limit]
    E --> F[Tampilkan persen, sisa, dan status]
    F --> G{Perlu ubah?}
    G -- Ya --> H[Edit batas total/kategori]
    H --> I[Simpan SQLite/localStorage]
    G -- Tidak --> J[Selesai]
```

## 9. Alur Pengelolaan Utang

```mermaid
flowchart TD
    A[Tambah utang] --> B[Isi nominal, jatuh tempo, dan cicilan]
    B --> C[Simpan profil utang]
    C --> D[Hitung kewajiban awal]
    D --> E{Aksi pengguna}
    E --> F[Bayar cicilan]
    E --> G[Tambah biaya/denda]
    E --> H[Edit atau hapus utang]
    F --> I[Simpan transaksi pembayaran]
    G --> J[Simpan debt fee]
    I --> K[Alokasikan ke cicilan]
    J --> K
    K --> L[Hitung sisa dan status]
```

## 10. Alur Pengaturan

Pengguna dapat membuka avatar pada beranda untuk:

- Mengubah nama dan avatar.
- Mengubah tema.
- Mengatur pengingat harian.
- Membuka kategori kustom.
- Mengecek pembaruan aplikasi.

## 11. User Flow Konsistensi

Alur di atas mengikuti implementasi route dan fungsi database yang tersedia. Fitur login, sinkronisasi cloud, atau multi-role **tidak ditemukan**.
