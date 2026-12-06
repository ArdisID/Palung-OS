<?php

namespace Database\Seeders;

use App\Models\AuditLog;
use App\Models\Delivery;
use App\Models\Facility;
use App\Models\Medicine;
use App\Models\MedicineBatch;
use App\Models\RedistributionRequest;
use App\Models\StockMovement;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (Facility::count() > 0) {
            return;
        }

        $today = Carbon::now();

        // 1. Facilities
        $dinkes = Facility::create([
            'code' => 'DKK-SMG-00',
            'name' => 'Dinas Kesehatan Kota Semarang',
            'type' => 'dinkes',
            'address' => 'Jl. Pandanaran No. 79, Mugassari',
            'district' => 'Semarang Selatan',
            'latitude' => -6.9896,
            'longitude' => 110.4153,
            'phone' => '(024) 8415269',
        ]);

        $tlogosari = Facility::create([
            'code' => 'PKM-TLG-01',
            'name' => 'Puskesmas Tlogosari Kulon',
            'type' => 'puskesmas',
            'address' => 'Jl. Taman Tlogosari Raya No. 1',
            'district' => 'Pedurungan',
            'latitude' => -6.9924,
            'longitude' => 110.4567,
            'phone' => '(024) 6712301',
        ]);

        $banyumanik = Facility::create([
            'code' => 'PKM-BYM-02',
            'name' => 'Puskesmas Banyumanik',
            'type' => 'puskesmas',
            'address' => 'Jl. Karangrejo Raya No. 12',
            'district' => 'Banyumanik',
            'latitude' => -7.0581,
            'longitude' => 110.4198,
            'phone' => '(024) 7472811',
        ]);

        $gayamsari = Facility::create([
            'code' => 'PKM-GYM-03',
            'name' => 'Puskesmas Gayamsari',
            'type' => 'puskesmas',
            'address' => 'Jl. Slamet Riyadi No. 4A',
            'district' => 'Gayamsari',
            'latitude' => -6.9964,
            'longitude' => 110.4439,
            'phone' => '(024) 6701122',
        ]);

        $ngaliyan = Facility::create([
            'code' => 'PKM-NGN-04',
            'name' => 'Puskesmas Ngaliyan',
            'type' => 'puskesmas',
            'address' => 'Jl. Prof. Dr. Hamka No. 54',
            'district' => 'Ngaliyan',
            'latitude' => -7.0011,
            'longitude' => 110.3472,
            'phone' => '(024) 7604488',
        ]);

        // 2. Users (default demo password: palung2027)
        $passwordHash = Hash::make('palung2027');

        $admin = User::create([
            'name' => 'dr. Hendra Wijaya, M.Kes',
            'email' => 'dinkes@palung.local',
            'password' => $passwordHash,
            'role' => 'admin_dinkes',
            'facility_id' => $dinkes->id,
            'nip_sipa' => '197804122005011004',
            'is_active' => true,
            'deactivated_at' => null,
            'provisioned_by' => null,
            'must_change_password' => false,
            'title' => 'Kepala Seksi Farmasi Dinkes',
        ]);

        $aptTlogosari = User::create([
            'name' => 'Apt. Rina Marlina, S.Farm',
            'email' => 'apoteker.tlogosari@palung.local',
            'password' => $passwordHash,
            'role' => 'apoteker',
            'facility_id' => $tlogosari->id,
            'nip_sipa' => 'SIPA-3374/2024/0182',
            'is_active' => true,
            'deactivated_at' => null,
            'provisioned_by' => $admin->id,
            'must_change_password' => false,
            'title' => 'Apoteker Penanggung Jawab',
        ]);

        $aptBanyumanik = User::create([
            'name' => 'Apt. Dimas Pratama, S.Farm',
            'email' => 'apoteker.banyumanik@palung.local',
            'password' => $passwordHash,
            'role' => 'apoteker',
            'facility_id' => $banyumanik->id,
            'nip_sipa' => 'SIPA-3374/2024/0219',
            'is_active' => true,
            'deactivated_at' => null,
            'provisioned_by' => $admin->id,
            'must_change_password' => false,
            'title' => 'Apoteker Penanggung Jawab',
        ]);

        $kurir = User::create([
            'name' => 'Budi Santoso',
            'email' => 'kurir@palung.local',
            'password' => $passwordHash,
            'role' => 'kurir',
            'facility_id' => null,
            'nip_sipa' => '199108202019031007',
            'is_active' => true,
            'deactivated_at' => null,
            'provisioned_by' => $admin->id,
            'must_change_password' => false,
            'title' => 'Petugas Distribusi Logistik',
        ]);

        // 3. Medicines
        $amx = Medicine::create([
            'sku_code' => 'OBT-AMX-500',
            'generic_name' => 'Amoxicillin',
            'dosage_form' => 'kaplet',
            'strength' => '500mg',
            'unit' => 'kaplet',
            'regulatory_class' => 'keras',
            'storage_condition' => 'suhu_ruang',
            'is_redistributable' => true,
        ]);

        $pct = Medicine::create([
            'sku_code' => 'OBT-PCT-500',
            'generic_name' => 'Paracetamol',
            'dosage_form' => 'tablet',
            'strength' => '500mg',
            'unit' => 'tablet',
            'regulatory_class' => 'bebas',
            'storage_condition' => 'suhu_ruang',
            'is_redistributable' => true,
        ]);

        $met = Medicine::create([
            'sku_code' => 'OBT-MET-500',
            'generic_name' => 'Metformin HCl',
            'dosage_form' => 'tablet',
            'strength' => '500mg',
            'unit' => 'tablet',
            'regulatory_class' => 'keras',
            'storage_condition' => 'suhu_ruang',
            'is_redistributable' => true,
        ]);

        $ins = Medicine::create([
            'sku_code' => 'OBT-INS-100',
            'generic_name' => 'Insulin Glargine',
            'dosage_form' => 'injeksi pen',
            'strength' => '100 IU/ml',
            'unit' => 'pen',
            'regulatory_class' => 'keras',
            'storage_condition' => 'cold_chain_2_8c',
            'is_redistributable' => true,
        ]);

        $orl = Medicine::create([
            'sku_code' => 'OBT-ORL-200',
            'generic_name' => 'Oralit Natrium Klorida',
            'dosage_form' => 'serbuk',
            'strength' => '200ml',
            'unit' => 'sachet',
            'regulatory_class' => 'bebas',
            'storage_condition' => 'suhu_ruang',
            'is_redistributable' => true,
        ]);

        $cod = Medicine::create([
            'sku_code' => 'OBT-COD-010',
            'generic_name' => 'Codeine Fosfat',
            'dosage_form' => 'tablet',
            'strength' => '10mg',
            'unit' => 'tablet',
            'regulatory_class' => 'narkotika_psikotropika',
            'storage_condition' => 'suhu_ruang',
            'is_redistributable' => false,
        ]);

        // 4. Medicine Batches
        // Tlogosari Kulon
        MedicineBatch::create([
            'facility_id' => $tlogosari->id,
            'medicine_id' => $amx->id,
            'batch_number' => 'TLG-AMX-2409',
            'expiry_date' => $today->copy()->addDays(165)->format('Y-m-d'),
            'physical_qty' => 280,
            'reserved_qty' => 0,
            'average_daily_usage' => 70,
            'input_source' => 'manual',
        ]);
        MedicineBatch::create([
            'facility_id' => $tlogosari->id,
            'medicine_id' => $pct->id,
            'batch_number' => 'TLG-PCT-2501',
            'expiry_date' => $today->copy()->addDays(240)->format('Y-m-d'),
            'physical_qty' => 1900,
            'reserved_qty' => 0,
            'average_daily_usage' => 85,
            'input_source' => 'ocr_verified',
        ]);
        MedicineBatch::create([
            'facility_id' => $tlogosari->id,
            'medicine_id' => $ins->id,
            'batch_number' => 'TLG-INS-2406',
            'expiry_date' => $today->copy()->addDays(95)->format('Y-m-d'),
            'physical_qty' => 18,
            'reserved_qty' => 0,
            'average_daily_usage' => 4,
            'input_source' => 'manual',
        ]);
        MedicineBatch::create([
            'facility_id' => $tlogosari->id,
            'medicine_id' => $met->id,
            'batch_number' => 'TLG-MET-2411',
            'expiry_date' => $today->copy()->addDays(210)->format('Y-m-d'),
            'physical_qty' => 1120,
            'reserved_qty' => 0,
            'average_daily_usage' => 40,
            'input_source' => 'manual',
        ]);
        MedicineBatch::create([
            'facility_id' => $tlogosari->id,
            'medicine_id' => $cod->id,
            'batch_number' => 'TLG-COD-2404',
            'expiry_date' => $today->copy()->addDays(54)->format('Y-m-d'),
            'physical_qty' => 220,
            'reserved_qty' => 0,
            'average_daily_usage' => 3,
            'input_source' => 'manual',
        ]);

        // Banyumanik
        MedicineBatch::create([
            'facility_id' => $banyumanik->id,
            'medicine_id' => $amx->id,
            'batch_number' => 'BYM-AMX-B204',
            'expiry_date' => $today->copy()->addDays(52)->format('Y-m-d'),
            'physical_qty' => 2400,
            'reserved_qty' => 0,
            'average_daily_usage' => 35,
            'input_source' => 'ocr_verified',
        ]);
        MedicineBatch::create([
            'facility_id' => $banyumanik->id,
            'medicine_id' => $pct->id,
            'batch_number' => 'BYM-PCT-9910',
            'expiry_date' => $today->copy()->addDays(195)->format('Y-m-d'),
            'physical_qty' => 3100,
            'reserved_qty' => 0,
            'average_daily_usage' => 50,
            'input_source' => 'manual',
        ]);
        MedicineBatch::create([
            'facility_id' => $banyumanik->id,
            'medicine_id' => $orl->id,
            'batch_number' => 'BYM-ORL-4412',
            'expiry_date' => $today->copy()->addDays(74)->format('Y-m-d'),
            'physical_qty' => 1650,
            'reserved_qty' => 0,
            'average_daily_usage' => 20,
            'input_source' => 'manual',
        ]);
        MedicineBatch::create([
            'facility_id' => $banyumanik->id,
            'medicine_id' => $met->id,
            'batch_number' => 'BYM-MET-3021',
            'expiry_date' => $today->copy()->addDays(140)->format('Y-m-d'),
            'physical_qty' => 300,
            'reserved_qty' => 0,
            'average_daily_usage' => 30,
            'input_source' => 'manual',
        ]);

        // Gayamsari
        MedicineBatch::create([
            'facility_id' => $gayamsari->id,
            'medicine_id' => $amx->id,
            'batch_number' => 'GYM-AMX-7712',
            'expiry_date' => $today->copy()->addDays(112)->format('Y-m-d'),
            'physical_qty' => 1950,
            'reserved_qty' => 0,
            'average_daily_usage' => 45,
            'input_source' => 'manual',
        ]);
        $gymInsBatch = MedicineBatch::create([
            'facility_id' => $gayamsari->id,
            'medicine_id' => $ins->id,
            'batch_number' => 'GYM-INS-C882',
            'expiry_date' => $today->copy()->addDays(58)->format('Y-m-d'),
            'physical_qty' => 145,
            'reserved_qty' => 20,
            'average_daily_usage' => 2,
            'input_source' => 'ocr_verified',
        ]);
        MedicineBatch::create([
            'facility_id' => $gayamsari->id,
            'medicine_id' => $met->id,
            'batch_number' => 'GYM-MET-5501',
            'expiry_date' => $today->copy()->addDays(200)->format('Y-m-d'),
            'physical_qty' => 2200,
            'reserved_qty' => 0,
            'average_daily_usage' => 25,
            'input_source' => 'manual',
        ]);

        // Ngaliyan
        MedicineBatch::create([
            'facility_id' => $ngaliyan->id,
            'medicine_id' => $orl->id,
            'batch_number' => 'NGN-ORL-1120',
            'expiry_date' => $today->copy()->addDays(150)->format('Y-m-d'),
            'physical_qty' => 160,
            'reserved_qty' => 0,
            'average_daily_usage' => 40,
            'input_source' => 'manual',
        ]);
        MedicineBatch::create([
            'facility_id' => $ngaliyan->id,
            'medicine_id' => $met->id,
            'batch_number' => 'NGN-MET-2204',
            'expiry_date' => $today->copy()->addDays(180)->format('Y-m-d'),
            'physical_qty' => 520,
            'reserved_qty' => 0,
            'average_daily_usage' => 48,
            'input_source' => 'manual',
        ]);
        $ngnPctBatch = MedicineBatch::create([
            'facility_id' => $ngaliyan->id,
            'medicine_id' => $pct->id,
            'batch_number' => 'NGN-PCT-3310',
            'expiry_date' => $today->copy()->addDays(88)->format('Y-m-d'),
            'physical_qty' => 2700,
            'reserved_qty' => 0,
            'average_daily_usage' => 42,
            'input_source' => 'manual',
        ]);

        // 5. Redistribution Requests
        $req1 = RedistributionRequest::create([
            'request_code' => 'RDT-2026-0041',
            'donor_facility_id' => $gayamsari->id,
            'receiver_facility_id' => $tlogosari->id,
            'medicine_id' => $ins->id,
            'batch_id' => $gymInsBatch->id,
            'requested_qty' => 20,
            'approved_qty' => 20,
            'recommendation_score' => 91.5,
            'score_breakdown' => [
                'urgency' => 85,
                'expiry_risk' => 100,
                'surplus_capacity' => 100,
                'distance_efficiency' => 100,
            ],
            'justification_text' => 'Puskesmas Gayamsari memiliki surplus 97 pen di atas stok aman 14 hari, batch GYM-INS-C882 kedaluwarsa dalam 58 hari, berjarak 2.1 km (estimasi 10 menit), wajib Cold Box 2-8C.',
            'distance_km' => 2.1,
            'estimated_minutes' => 10,
            'status' => 'in_transit',
            'requested_by' => $aptTlogosari->id,
            'approved_by' => $aptBanyumanik->id,
            'created_at' => $today->copy()->subHours(5),
            'updated_at' => $today->copy()->subHours(2),
        ]);

        $req2 = RedistributionRequest::create([
            'request_code' => 'RDT-2026-0039',
            'donor_facility_id' => $ngaliyan->id,
            'receiver_facility_id' => $banyumanik->id,
            'medicine_id' => $pct->id,
            'batch_id' => $ngnPctBatch->id,
            'requested_qty' => 600,
            'approved_qty' => 600,
            'recommendation_score' => 79.0,
            'score_breakdown' => [
                'urgency' => 60,
                'expiry_risk' => 80,
                'surplus_capacity' => 100,
                'distance_efficiency' => 55,
            ],
            'justification_text' => 'Puskesmas Ngaliyan memiliki surplus Paracetamol 500mg yang aman didistribusikan ke Banyumanik dengan jarak tempuh 13.4 km.',
            'distance_km' => 13.4,
            'estimated_minutes' => 41,
            'status' => 'completed',
            'requested_by' => $aptBanyumanik->id,
            'approved_by' => $admin->id,
            'created_at' => $today->copy()->subHours(48),
            'updated_at' => $today->copy()->subHours(42),
        ]);

        // 6. Deliveries
        Delivery::create([
            'redistribution_id' => $req1->id,
            'courier_id' => $kurir->id,
            'handover_token' => '482915',
            'requires_cold_chain' => true,
            'picked_up_at' => $today->copy()->subHours(2),
            'delivered_at' => null,
            'delivery_notes' => 'Gunakan Cool Box terkalibrasi suhu 2-8 derajat Celcius.',
            'status' => 'in_transit',
        ]);

        Delivery::create([
            'redistribution_id' => $req2->id,
            'courier_id' => $kurir->id,
            'handover_token' => '731094',
            'requires_cold_chain' => false,
            'picked_up_at' => $today->copy()->subHours(44),
            'delivered_at' => $today->copy()->subHours(42),
            'delivery_notes' => 'Diterima lengkap di gudang farmasi Banyumanik.',
            'status' => 'delivered',
        ]);

        // 7. Stock Movements
        StockMovement::create([
            'batch_id' => $gymInsBatch->id,
            'facility_id' => $gayamsari->id,
            'movement_type' => 'reserve_lock',
            'quantity_change' => -20,
            'balance_after' => 125,
            'reference_type' => 'redistribution_request',
            'reference_id' => 'RDT-2026-0041',
            'actor_id' => $aptTlogosari->id,
            'created_at' => $today->copy()->subHours(5),
        ]);

        StockMovement::create([
            'batch_id' => $ngnPctBatch->id,
            'facility_id' => $ngaliyan->id,
            'movement_type' => 'transfer_out',
            'quantity_change' => -600,
            'balance_after' => 2700,
            'reference_type' => 'redistribution_request',
            'reference_id' => 'RDT-2026-0039',
            'actor_id' => $kurir->id,
            'created_at' => $today->copy()->subHours(42),
        ]);

        // 8. Audit Logs
        AuditLog::create([
            'actor_id' => $aptTlogosari->id,
            'actor_name' => $aptTlogosari->name,
            'actor_role' => $aptTlogosari->role,
            'action' => 'REDISTRIBUTION_REQUESTED',
            'entity_type' => 'redistribution_requests',
            'entity_id' => 'RDT-2026-0041',
            'old_values' => ['available_qty' => 145, 'reserved_qty' => 0],
            'new_values' => ['available_qty' => 125, 'reserved_qty' => 20, 'status' => 'requested'],
            'ip_address' => '10.24.18.14',
            'user_agent' => 'PALUNG-Web/1.0',
            'created_at' => $today->copy()->subHours(5),
        ]);

        AuditLog::create([
            'actor_id' => $kurir->id,
            'actor_name' => $kurir->name,
            'actor_role' => $kurir->role,
            'action' => 'DELIVERY_PICKED_UP',
            'entity_type' => 'deliveries',
            'entity_id' => 'RDT-2026-0041',
            'old_values' => ['status' => 'approved', 'picked_up_at' => null],
            'new_values' => ['status' => 'in_transit', 'requires_cold_chain' => true],
            'ip_address' => '10.24.91.7',
            'user_agent' => 'PALUNG-Mobile/1.0',
            'created_at' => $today->copy()->subHours(2),
        ]);

        AuditLog::create([
            'actor_id' => $kurir->id,
            'actor_name' => $kurir->name,
            'actor_role' => $kurir->role,
            'action' => 'DELIVERY_COMPLETED',
            'entity_type' => 'redistribution_requests',
            'entity_id' => 'RDT-2026-0039',
            'old_values' => ['status' => 'in_transit', 'receiver_batch_qty' => 0],
            'new_values' => ['status' => 'completed', 'transferred_qty' => 600, 'handover_verified' => true],
            'ip_address' => '10.24.91.7',
            'user_agent' => 'PALUNG-Mobile/1.0',
            'created_at' => $today->copy()->subHours(42),
        ]);
    }
}
