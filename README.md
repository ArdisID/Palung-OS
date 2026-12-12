<p align="left">
  <img src="frontend/src/assets/palung-lockup.png" alt="Logo PALUNG-OS" width="190" />
</p>

# PALUNG-OS (Platform Analitik Lintas-Unit & Navigasi Gudang Obat Sistematis)

Aplikasi manajemen dan orkestrasi redistribusi horizontal stok obat antar-Puskesmas di tingkat Dinas Kesehatan Kota Semarang untuk mencegah kekosongan obat (*stock-out*) sekaligus menekan risiko kedaluwarsa.

- **Kompetisi:** Web Application Competition TECHCOMFEST 2027
- **Subtema:** Smart Governance & Public Service
- **Dukungan SDGs:** **SDG 16** (Tata Kelola Publik Transparan & Akuntabel) dan **SDG 3** (Ketahanan Akses Obat Esensial di Layanan Kesehatan Primer)

<p align="center">
  <img src="docs/screenshots/hero-mockup.png" alt="Preview PALUNG-OS di Layar Laptop dan Smartphone" width="100%" />
</p>

---

## Pratinjau Antarmuka (Desktop & Mobile)

Seluruh antarmuka dibangun dalam **100% Light Mode** dengan target sentuh minimal `44x44 px`, `0` horizontal overflow di mobile (`375px`) hingga desktop (`1536px`), serta kontras teks **WCAG AA**.

### 1. Portal Masuk (Akses Tertutup Tanpa Sign-Up)

| Tampilan Laptop (Desktop `1280px`) | Tampilan HP (Mobile `375px`) |
| :---: | :---: |
| <img src="docs/screenshots/login-desktop.png" alt="Halaman Login PALUNG-OS Desktop" width="640" /> | <img src="docs/screenshots/login-mobile.png" alt="Halaman Login PALUNG-OS Mobile" width="210" /> |

### 2. Admin Dinas Kesehatan (Command Center & Pengawasan Wilayah)

| Tampilan Laptop (Desktop `1280px`) | Tampilan HP (Mobile `375px`) |
| :---: | :---: |
| <img src="docs/screenshots/dinkes-desktop.png" alt="Command Center Admin Dinkes Desktop" width="640" /> | <img src="docs/screenshots/dinkes-mobile.png" alt="Command Center Admin Dinkes Mobile" width="210" /> |

### 3. Apoteker Puskesmas (Inventaris Batch & Floating Mobile Dock)

| Tampilan Laptop (Desktop `1280px`) | Tampilan HP (Mobile `375px`) |
| :---: | :---: |
| <img src="docs/screenshots/apoteker-desktop.png" alt="Inventaris Apoteker Desktop" width="640" /> | <img src="docs/screenshots/apoteker-mobile.png" alt="Inventaris Apoteker Mobile" width="210" /> |

### 4. Kurir Logistik (Tugas Pengantaran & Handover Token 6-Digit)

| Tampilan Laptop (Desktop `1280px`) | Tampilan HP (Mobile `375px`) |
| :---: | :---: |
| <img src="docs/screenshots/kurir-desktop.png" alt="Portal Kurir Logistik Desktop" width="640" /> | <img src="docs/screenshots/kurir-mobile.png" alt="Portal Kurir Logistik Mobile" width="210" /> |

---

## Struktur Monorepo

```text
Palung-OS/
├── frontend/               # Aplikasi SPA React 19 + Vite 8 + Tailwind CSS + TanStack + Recharts + Leaflet + Tesseract.js
│   ├── public/
│   ├── src/
│   │   ├── assets/         # Identitas visual PALUNG-OS & ilustrasi halaman masuk
│   │   ├── components/     # Komponen UI Radix/shadcn, AccountMenu, FloatingMobileDock, StatusBadge, StateView
│   │   ├── features/       # Halaman Landing, Login, Dashboard Dinkes, Inventaris & OCR, Redistribusi, Kurir
│   │   ├── layouts/        # DashboardShell (Admin Dinkes & Apoteker) dan KurirLayout
│   │   ├── lib/            # Axios client, algoritma MCDS, apotekerTheme, kalkulasi DOI/Haversine, serviceAdapter
│   │   ├── mock/           # Seed data simulasi lokal (4 akun, 5 unit, 6 SKU, 15 batch)
│   │   ├── routes/         # Konfigurasi routing & RBAC RoleGuard
│   │   └── stores/         # Zustand session & auth store
│   ├── .env.example
│   └── package.json
├── backend/                # REST API Laravel 11 + Laravel Sanctum + PostgreSQL + DatabaseSeeder
│   ├── app/                # Controllers Api (Auth, Dashboard, Inventory, Redistribution, Courier, Audit, UserManagement) & McdsService
│   ├── database/           # Migrasi 8 tabel inti & DatabaseSeeder (4 akun demo)
│   ├── routes/             # Endpoint REST API & route SPA web
│   └── README.md           # Dokumentasi kontrak API & skema database
├── docs/
│   └── screenshots/        # Hero mockup Laptop + HP & galeri preview Desktop/Mobile
├── .gitignore              # Perlindungan monorepo Node/Vite & Laravel
└── README.md               # Dokumentasi utama repositori (file ini)
```

---

## Cara Menjalankan Aplikasi

### 1. Frontend (`frontend/`)

Pastikan Node.js 20+ dan npm sudah terpasang.

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Aplikasi berjalan secara default di `http://localhost:5173`.

- **Mode Simulasi Lokal (`VITE_USE_MOCK=true` di `.env`):** Seluruh alur lintas peran (Command Center, OCR Scan, Pengajuan & Pembatalan Redistribusi, Verifikasi Token 6-Digit Kurir, Manajemen Akun Petugas, Audit Trail) aktif penuh di browser menggunakan `localStorage` tanpa memerlukan server backend.
- **Mode API Terhubung (`VITE_USE_MOCK=false` di `.env`):** Ubah `.env` menjadi `VITE_USE_MOCK=false` dan arahkan `VITE_API_URL=http://localhost:8000/api` untuk terhubung ke Laravel Sanctum REST API.

Perintah verifikasi kualitas frontend:

```bash
cd frontend
npm run lint
npm run build
```

### 2. Backend (`backend/`)

Backend Laravel 11 REST API beserta migrasi PostgreSQL dan seeder demo tersedia pada folder `backend/` (kontrak endpoint lengkap juga terdokumentasi di [backend/README.md](backend/README.md)):

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve --port=8000
```

---

## Akun Demo Simulasi (Sandi Standar: `palung2027`)

Halaman `/login` menyediakan **Akses Cepat Simulasi Juri** (masuk 1 klik atau isi form otomatis) serta kebijakan akses tertutup tanpa menu pendaftaran publik.

| Peran | Nama Akun | Email Dinas | Unit Penempatan | Fokus Workspace |
| :--- | :--- | :--- | :--- | :--- |
| **Admin Dinkes** | dr. Hendra Wijaya, M.Kes | `dinkes@palung.local` | Dinas Kesehatan Kota Semarang (`DKK-SMG-00`) | Command Center Peta, Master Data & Closed Provisioning, Audit Trail |
| **Apoteker (Defisit)** | Apt. Rina Marlina, S.Farm | `apoteker.tlogosari@palung.local` | Puskesmas Tlogosari Kulon (`PKM-TLG-01`) | Pemantauan Batch Kritis, Scan OCR, Pengajuan Donor & Cetak SBBK |
| **Apoteker (Surplus/Donor)** | Apt. Dimas Pratama, S.Farm | `apoteker.banyumanik@palung.local` | Puskesmas Banyumanik (`PKM-BYM-02`) | Persetujuan Permintaan Masuk, Pelepasan Stok, Cetak SBBK |
| **Kurir Logistik** | Budi Santoso | `kurir@palung.local` | Lintas Puskesmas (`PKM` -> `PKM`) | Daftar Tugas Pengantaran, Peringatan Cold Chain 2-8C, Token 6-Digit |

---

## Ringkasan Fitur Utama

1. **Command Center Wilayah (Admin Dinkes):** Peta interaktif Leaflet sebaran 4 Puskesmas dan koridor redistribusi aktif, grafik perbandingan *Days of Inventory* (DOI) Recharts dengan filter cakupan, indikator ketahanan batch wilayah, dan daftar prioritas kritis.
2. **Closed Provisioning (Manajemen Akun Petugas):** Admin Dinkes mendaftarkan akun Apoteker dan Kurir baru (validasi NIP/SIPA, penempatan faskes khusus Apoteker, sandi sementara) serta melakukan *soft deactivate* / *reactivate* dengan pencatatan audit otomatis.
3. **Inventaris Batch & Scan OCR Human-in-the-Loop Gate:** Pemantauan DOI harian (`ADU`) tiap batch menggunakan TanStack Table dan pemindaian kemasan obat lokal via `tesseract.js` yang mewajibkan konfirmasi manusia sebelum disimpan.
4. **Smart Redistribution Engine (MCDS) + SBBK + Pembatalan Atomik:** Perhitungan skor Multi-Criteria Decision Support (Urgency, Expiry Risk, Surplus Capacity, Distance Efficiency) dengan pagar pengaman buffer donor >= 14 hari dan blokir otomatis golongan Narkotika/Psikotropika (`SIPNAP`), pratinjau/cetak **Surat Bukti Barang Keluar (SBBK)** siap PDF, serta pembatalan pengajuan yang melepaskan `reserved_qty` secara atomik.
5. **Portal Kurir & Verifikasi Token 6-Digit:** Alur mobile-first pengambilan paket (`pickup`), peringatan *Cold Chain 2-8C*, dan penyelesaian serah terima menggunakan token 6-digit unik milik Apoteker penerima.
6. **Audit Trail Append-Only & Ekspor CSV:** Pencatatan permanen setiap aksi mutasi stok dan akun lengkap dengan tampilan perbedaan nilai (`old_values` vs `new_values`) serta ekspor laporan `.csv`.

---

## Tautan Demo & Presentasi

| Sumber Daya | Tautan |
| :--- | :--- |
| **Live Demo Aplikasi** | _[Tambahkan URL deployment live di sini]_ |
| **Video Demo & Pitching** | _[Tambahkan tautan YouTube / Google Drive di sini]_ |
| **Dokumen Desain UI** | [frontend/DESIGN.md](frontend/DESIGN.md) |
| **Kontrak API Backend** | [backend/README.md](backend/README.md) |
