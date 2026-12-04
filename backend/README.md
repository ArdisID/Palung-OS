# PALUNG-OS Backend (Laravel 11 + PostgreSQL + Sanctum)

Panduan integrasi dan kontrak API backend untuk **PALUNG-OS** (*Platform Analitik Lintas-Unit & Navigasi Gudang Obat Sistematis*), dipetakan langsung dari kontrak adaptor frontend pada [`frontend/src/lib/serviceAdapter.js`](../frontend/src/lib/serviceAdapter.js) dan struktur data pada [`frontend/src/mock/seedData.js`](../frontend/src/mock/seedData.js).

## 1. Konvensi Integrasi & Keamanan

- **Base URL API:** `http://localhost:8000/api` (dikonfigurasi pada `frontend/.env` -> `VITE_API_URL` dengan `VITE_USE_MOCK=false`).
- **Autentikasi:** Laravel Sanctum Personal Access Token (`Authorization: Bearer <token>`, `Accept: application/json`, `Content-Type: application/json`). Respons HTTP `401` otomatis membersihkan sesi frontend dan mengarahkan ke `/login`.
- **Closed Provisioning (Tanpa Registrasi Publik):** Tidak ada endpoint `/auth/register`. Akun petugas (`apoteker` dan `kurir`) hanya dibuat, dinonaktifkan (*soft deactivate*), atau diaktifkan kembali oleh `admin_dinkes`.
- **Akun Nonaktif:** Jika `users.is_active === false`, endpoint `POST /auth/login` wajib menolak login (HTTP `403` atau `422`) beserta pesan operasional resmi.

## 2. Skema Basis Data PostgreSQL (8 Tabel Utama)

### 2.1 `users` (Termasuk Kolom Closed Provisioning)
| Kolom | Tipe & Keterangan |
| :--- | :--- |
| `id` | `BIGSERIAL PRIMARY KEY` |
| `name` | `VARCHAR(120) NOT NULL` |
| `email` | `VARCHAR(160) UNIQUE NOT NULL` (email dinas) |
| `password` | `VARCHAR(255) NOT NULL` (bcrypt/argon2) |
| `role` | `VARCHAR(30) NOT NULL` (`admin_dinkes` \| `apoteker` \| `kurir`) |
| `facility_id` | `BIGINT NULL REFERENCES facilities(id)` (`NULL` untuk `kurir`, wajib untuk `apoteker`) |
| `nip_sipa` | `VARCHAR(60) NOT NULL` (NIP pegawai / Nomor SIPA apoteker) |
| `is_active` | `BOOLEAN NOT NULL DEFAULT TRUE` |
| `deactivated_at` | `TIMESTAMPTZ NULL` |
| `provisioned_by` | `BIGINT NULL REFERENCES users(id)` (ID Admin Dinkes pembuat akun) |
| `must_change_password` | `BOOLEAN NOT NULL DEFAULT TRUE` |
| `title` | `VARCHAR(120) NULL` |
| `phone` | `VARCHAR(30) NULL` |
| `work_shift` | `VARCHAR(60) NULL` |
| `avatar_url` | `TEXT NULL` |
| `avatar_theme` | `VARCHAR(40) NULL` |
| `avatar_initials` | `VARCHAR(4) NULL` |
| `created_at`, `updated_at` | `TIMESTAMPTZ` |

### 2.2 `facilities`
`id`, `code` (unik, contoh `DKK-SMG-00`, `PKM-TLG-01`), `name`, `type` (`dinkes` \| `puskesmas`), `address`, `district`, `latitude`, `longitude`, `phone`, `created_at`, `updated_at`.

### 2.3 `medicines`
`id`, `sku_code` (unik), `generic_name`, `dosage_form`, `strength`, `unit`, `regulatory_class` (`bebas` \| `bebas_terbatas` \| `keras` \| `narkotika_psikotropika`), `storage_condition` (`suhu_ruang` \| `cold_chain_2_8c`), `is_redistributable` (`BOOLEAN`), `created_at`, `updated_at`.

### 2.4 `medicine_batches`
`id`, `facility_id` (`FK -> facilities`), `medicine_id` (`FK -> medicines`), `batch_number`, `expiry_date` (`DATE`), `physical_qty` (`INTEGER >= 0`), `reserved_qty` (`INTEGER >= 0`), `average_daily_usage` (`INTEGER >= 1`), `input_source` (`manual` \| `ocr_verified`), `packaging_image_url` (`TEXT NULL`), `created_at`, `updated_at`.
*(Stok tersedia = `GREATEST(0, physical_qty - reserved_qty)`; DOI = `FLOOR(available_qty / average_daily_usage)`.)*

### 2.5 `redistribution_requests`
`id`, `request_code` (unik, contoh `RDT-2026-0041`), `donor_facility_id`, `receiver_facility_id`, `medicine_id`, `batch_id`, `requested_qty`, `approved_qty` (`NULL` sampai disetujui), `recommendation_score` (`NUMERIC(5,2)`), `score_breakdown` (`JSONB`: `urgency`, `expiry_risk`, `surplus_capacity`, `distance_efficiency`), `justification_text`, `distance_km`, `estimated_minutes`, `status` (`requested` \| `approved` \| `in_transit` \| `completed` \| `rejected` \| `cancelled`), `rejection_reason` (`TEXT NULL`), `cancellation_reason` (`TEXT NULL`), `cancelled_by` (`FK -> users NULL`), `cancelled_at` (`TIMESTAMPTZ NULL`), `requested_by`, `approved_by`, `created_at`, `updated_at`.

### 2.6 `deliveries`
`id`, `redistribution_id` (`FK -> redistribution_requests`), `courier_id` (`FK -> users`), `handover_token` (`CHAR(6)`), `requires_cold_chain` (`BOOLEAN`), `picked_up_at`, `delivered_at`, `delivery_notes`, `status` (`assigned` \| `in_transit` \| `delivered`), `created_at`, `updated_at`.

### 2.7 `stock_movements`
`id`, `batch_id`, `facility_id`, `movement_type` (`reserve_lock` \| `reserve_release` \| `transfer_out` \| `transfer_in`), `quantity_change` (`INTEGER`), `balance_after` (`INTEGER`), `reference_type`, `reference_id`, `actor_id`, `created_at`.

### 2.8 `audit_logs` *(Append-Only, Tanpa Endpoint Update/Delete)*
`id`, `actor_id`, `actor_name`, `actor_role`, `action`, `entity_type`, `entity_id`, `old_values` (`JSONB NULL`), `new_values` (`JSONB NULL`), `ip_address`, `user_agent`, `created_at`.

## 3. Kontrak Endpoint API REST (`serviceAdapter.js`)

| Domain | Method & Path | Payload / Query | Peran & Perilaku Utama |
| :--- | :--- | :--- | :--- |
| Auth | `POST /auth/login` | `{ email, password }` | Mengembalikan `{ token, user, facility }`. Tolak bila `is_active === false`. |
| Auth | `PATCH /auth/profile` | `{ name, title, email, phone, work_shift, avatar_url, avatar_theme, avatar_initials }` | Memperbarui profil akun terautentikasi dan mengembalikan objek `user` terbaru. |
| Dashboard | `GET /dashboard/summary` | `-` | Ringkasan wilayah (total batch, kritis, waspada, aman/surplus, rata-rata DOI, transfer aktif). |
| Dashboard | `GET /dashboard/map` | `-` | Koordinat fasilitas, status agregat unit, batch kritis, dan rute koridor redistribusi aktif. |
| Inventaris | `GET /inventory/batches` | `?facility_id={id}` | Daftar batch tergabung dengan objek `medicine` dan `facility`, `available_qty`, `doi`, `health_status`. |
| Inventaris | `POST /inventory/batches` | `{ facility_id, medicine_id, batch_number, expiry_date, physical_qty, average_daily_usage, input_source, ocr_meta? }` | Mencatat batch baru (`manual` atau `ocr_verified`) serta menulis log audit `BATCH_CREATED`. |
| Redistribusi | `GET /redistribution/recommendations` | `-` | Menghitung kandidat donor berdasarkan skor MCDS dengan guardrail blokir NPP & buffer donor >= 14 hari. |
| Redistribusi | `GET /redistribution/requests` | `-` | Daftar transaksi redistribusi beserta relasi `donor_facility`, `receiver_facility`, `medicine`, `batch`, dan `delivery`. |
| Redistribusi | `POST /redistribution/requests` | `{ donor_facility_id, medicine_id, batch_id, requested_qty }` | Mengunci `reserved_qty` secara atomik (`lockForUpdate`), mencatat `stock_movements` (`reserve_lock`), dan menulis log `REDISTRIBUTION_REQUESTED`. |
| Redistribusi | `PATCH /redistribution/requests/{id}/respond` | `{ decision: 'approve' \| 'reject', approved_qty?, rejection_reason? }` | Jika `approve`, membuat entri `deliveries` + token 6-digit. Jika `reject`, melepas `reserved_qty` penuh. |
| Redistribusi | `PATCH /redistribution-requests/{id}/cancel` | `{ reason }` | Pembatalan pengajuan saat status `requested` atau `approved` (sebelum diambil kurir), melepas `reserved_qty`, mencatat `reserve_release` + log `REDISTRIBUTION_CANCELLED`. *(Perhatikan tanda hubung `redistribution-requests` sesuai panggilan di `serviceAdapter.js`.)* |
| Kurir | `GET /courier/deliveries` | `-` | Daftar pengiriman beserta detail request, obat, batch, rute donor -> penerima, dan status `requires_cold_chain`. |
| Kurir | `PATCH /courier/deliveries/{id}/pickup` | `-` | Mengubah status pengiriman & request menjadi `in_transit`, mengisi `picked_up_at`, menulis log `DELIVERY_PICKED_UP`. |
| Kurir | `POST /courier/deliveries/{id}/complete` | `{ handover_token, delivery_notes? }` | Memverifikasi token 6-digit; secara atomik mengurangi `physical_qty` & `reserved_qty` donor, menambah batch penerima, mencatat `transfer_out` + `transfer_in`, dan menulis log `DELIVERY_COMPLETED`. |
| Audit Trail | `GET /audit-logs` | `-` | Mengembalikan riwayat log permanen urut terbaru (`DESC`) dengan `old_values` & `new_values`. |
| Master Data | `GET /facilities` | `-` | Daftar seluruh fasilitas (`dinkes` & `puskesmas`). |
| Master Data | `GET /medicines` | `-` | Daftar master obat beserta `regulatory_class`, `storage_condition`, dan `is_redistributable`. |
| Provisioning | `GET /dinkes/users` | `-` | Daftar akun operasional (`apoteker`, `kurir`) beserta relasi `facility` (khusus `admin_dinkes`). |
| Provisioning | `POST /dinkes/users` | `{ name, email, nip_sipa, role, facility_id?, password }` | Membuat akun petugas baru dengan `provisioned_by`, `must_change_password: true`, dan log `USER_CREATED`. |
| Provisioning | `PATCH /dinkes/users/{id}/status` | `{ is_active }` | Soft-deactivate / reactivate petugas (melarang penonaktifan `admin_dinkes`), mencabut token aktif saat nonaktif, dan mencatat `USER_DEACTIVATED` / `USER_REACTIVATED`. |

## 4. Menjalankan Backend Laravel (Saat Kode PHP Tersedia)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
# Atur koneksi PostgreSQL pada .env (DB_CONNECTION=pgsql, DB_DATABASE=palung_os)
php artisan migrate --seed
php artisan serve --port=8000
```
