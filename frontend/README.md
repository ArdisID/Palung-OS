<p align="left">
  <img src="src/assets/palung-lockup.png" alt="Logo PALUNG-OS" width="180" />
</p>

# PALUNG-OS (Frontend)

Platform Analitik Lintas-Unit & Navigasi Gudang Obat Sistematis untuk tata kelola redistribusi obat antar-Puskesmas (Web Application Competition TECHCOMFEST 2027, Subtema Smart Governance & Public Service).

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Secara default, `.env` mengaktifkan `VITE_USE_MOCK=true` sehingga seluruh alur lintas-peran (Admin Dinkes, Apoteker Penerima/Donor, Kurir Logistik) dapat diuji langsung menggunakan data simulasi lokal sebelum API Laravel tersedia.

Untuk menghubungkan ke backend Laravel Sanctum:
1. Ubah `VITE_USE_MOCK=false` pada `.env`.
2. Arahkan `VITE_API_URL` ke base URL API Laravel (contoh: `http://localhost:8000/api`).

## Struktur Direktori

```
src/
├── components/ui/      # Komponen UI dasar berbasis Radix UI & Tailwind (Button, Modal, Drawer, StatusBadge, StateView)
├── features/
│   ├── auth/           # Login & pemilih akun simulasi lokal
│   ├── dashboard/      # Command Center Dinkes (Peta Leaflet, Recharts, Audit Trail, Master Data)
│   ├── inventory/      # Inventaris Batch (TanStack Table) & Scan OCR Kemasan (Tesseract.js)
│   ├── redistribution/ # Rekomendasi MCDS, Score Breakdown Drawer, Persetujuan Donor
│   └── courier/        # Tampilan mobile-first Kurir & verifikasi handover token 6-digit
├── layouts/            # DashboardShell (Dinkes & Apoteker) dan KurirLayout (mobile-first)
├── lib/                # Axios client, algoritma MCDS, kalkulasi DOI/Haversine, serviceAdapter
├── mock/               # Seed data simulasi lokal
├── routes/             # Konfigurasi routing dan RBAC guard
└── stores/             # Zustand state (auth session & UI layout)
```

## Catatan Pengumpulan Monorepo Techcomfest 2027

Sesuai ketentuan Rulebook (G.7), jika backend Laravel dikembangkan terpisah dan digabungkan untuk pengumpulan GitHub final, pindahkan proyek frontend ini ke folder `frontend/` berdampingan dengan `backend/` dalam satu repositori monorepo.

## Perintah Verifikasi

```bash
npm run lint
npm run build
```
