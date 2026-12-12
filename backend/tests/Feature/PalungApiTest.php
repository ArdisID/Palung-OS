<?php

namespace Tests\Feature;

use App\Models\Delivery;
use App\Models\MedicineBatch;
use App\Models\RedistributionRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PalungApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_unauthenticated_requests_return_401_json(): void
    {
        $this->getJson('/api/dashboard/summary')->assertStatus(401);
        $this->getJson('/api/inventory/batches')->assertStatus(401);
    }

    public function test_login_and_profile_update_flow(): void
    {
        // Wrong password
        $this->postJson('/api/auth/login', [
            'email' => 'dinkes@palung.local',
            'password' => 'wrongpass',
        ])->assertStatus(422);

        // Valid login (Admin Dinkes)
        $this->postJson('/api/auth/login', [
            'email' => 'dinkes@palung.local',
            'password' => 'palung2027',
        ])->assertOk()
            ->assertJsonStructure(['token', 'user', 'facility']);

        // Valid login (Apoteker)
        $res = $this->postJson('/api/auth/login', [
            'email' => 'apoteker.tlogosari@palung.local',
            'password' => 'palung2027',
        ])->assertOk()
            ->assertJsonStructure(['token', 'user', 'facility']);

        $token = $res->json('token');

        // Profile update
        $this->withToken($token)
            ->patchJson('/api/auth/profile', [
                'name' => 'Apt. Rina Marlina, M.Farm',
                'title' => 'Apoteker Penanggung Jawab',
                'email' => 'apoteker.tlogosari@palung.local',
                'phone' => '08123456789',
                'work_shift' => 'Shift Pagi (07:30 - 14:30)',
                'avatar_theme' => 'ink_lime',
                'avatar_initials' => 'RM',
            ])
            ->assertOk()
            ->assertJsonPath('name', 'Apt. Rina Marlina, M.Farm');
    }

    public function test_dashboard_and_master_data_endpoints(): void
    {
        $admin = User::where('email', 'dinkes@palung.local')->firstOrFail();

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/dashboard/summary')
            ->assertOk()
            ->assertJsonStructure([
                'criticalCount',
                'expiringSoonCount',
                'activeRedistributions',
                'completedSavedUnits',
                'totalBatches',
            ]);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/dashboard/map')
            ->assertOk()
            ->assertJsonStructure(['facilities', 'activeRoutes']);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/facilities')
            ->assertOk()
            ->assertJsonCount(5);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/medicines')
            ->assertOk()
            ->assertJsonCount(6);

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/audit-logs')
            ->assertOk();
    }

    public function test_inventory_list_and_create_batch(): void
    {
        $apoteker = User::where('email', 'apoteker.tlogosari@palung.local')->firstOrFail();

        $this->actingAs($apoteker, 'sanctum')
            ->getJson('/api/inventory/batches')
            ->assertOk()
            ->assertJsonStructure([
                '*' => ['id', 'batch_number', 'available_qty', 'doi', 'health_status', 'medicine', 'facility'],
            ]);

        $this->actingAs($apoteker, 'sanctum')
            ->postJson('/api/inventory/batches', [
                'medicine_id' => 1,
                'batch_number' => 'tlg-amx-2601',
                'expiry_date' => now()->addDays(180)->format('Y-m-d'),
                'physical_qty' => 500,
                'average_daily_usage' => 25,
                'input_source' => 'ocr_verified',
            ])
            ->assertCreated()
            ->assertJsonPath('batch_number', 'TLG-AMX-2601')
            ->assertJsonPath('available_qty', 500)
            ->assertJsonPath('doi', 20);
    }

    public function test_redistribution_mcds_request_approve_pickup_and_complete(): void
    {
        $receiverApt = User::where('email', 'apoteker.tlogosari@palung.local')->firstOrFail();
        $donorApt = User::where('email', 'apoteker.banyumanik@palung.local')->firstOrFail();
        $kurir = User::where('email', 'kurir@palung.local')->firstOrFail();

        // 1. Recommendations block NPP (Codeine) & return Amoxicillin from Banyumanik/Gayamsari
        $recRes = $this->actingAs($receiverApt, 'sanctum')
            ->getJson('/api/redistribution/recommendations')
            ->assertOk()
            ->assertJsonStructure(['recommendations', 'blockedItems']);

        $this->assertNotEmpty($recRes->json('recommendations'));
        $this->assertNotEmpty($recRes->json('blockedItems'));

        $firstRec = $recRes->json('recommendations.0');
        $donorBatchId = $firstRec['donorBatch']['id'];
        $donorBatchBefore = MedicineBatch::findOrFail($donorBatchId);

        // 2. Create request
        $createRes = $this->actingAs($receiverApt, 'sanctum')
            ->postJson('/api/redistribution/requests', [
                'donor_facility_id' => $firstRec['donorFacility']['id'],
                'medicine_id' => $firstRec['medicine']['id'],
                'batch_id' => $donorBatchId,
                'requested_qty' => 100,
            ])
            ->assertCreated();

        $requestId = $createRes->json('id');
        $this->assertEquals(
            $donorBatchBefore->reserved_qty + 100,
            MedicineBatch::findOrFail($donorBatchId)->reserved_qty
        );

        // 3. Approve request
        $approveRes = $this->actingAs($donorApt, 'sanctum')
            ->patchJson("/api/redistribution/requests/{$requestId}/respond", [
                'decision' => 'approve',
                'approved_qty' => 80,
            ])
            ->assertOk()
            ->assertJsonPath('request.status', 'approved');

        // 20 units should be released back
        $this->assertEquals(
            $donorBatchBefore->reserved_qty + 80,
            MedicineBatch::findOrFail($donorBatchId)->reserved_qty
        );

        $deliveryId = $approveRes->json('delivery.id');
        $handoverToken = $approveRes->json('delivery.handover_token');

        // 4. Courier pickup
        $this->actingAs($kurir, 'sanctum')
            ->patchJson("/api/courier/deliveries/{$deliveryId}/pickup")
            ->assertOk()
            ->assertJsonPath('status', 'in_transit');

        // 5. Courier complete with wrong token fails
        $this->actingAs($kurir, 'sanctum')
            ->postJson("/api/courier/deliveries/{$deliveryId}/complete", [
                'handover_token' => '000000',
            ])
            ->assertStatus(422);

        // 6. Courier complete with valid token transfers stock
        $this->actingAs($kurir, 'sanctum')
            ->postJson("/api/courier/deliveries/{$deliveryId}/complete", [
                'handover_token' => $handoverToken,
                'delivery_notes' => 'Diterima utuh.',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'delivered');

        $this->assertEquals('completed', RedistributionRequest::findOrFail($requestId)->status);
        $this->assertEquals(
            $donorBatchBefore->physical_qty - 80,
            MedicineBatch::findOrFail($donorBatchId)->physical_qty
        );
    }

    public function test_redistribution_cancel_releases_reserved_stock(): void
    {
        $receiverApt = User::where('email', 'apoteker.tlogosari@palung.local')->firstOrFail();
        $batch = MedicineBatch::where('batch_number', 'BYM-AMX-B204')->firstOrFail();

        $createRes = $this->actingAs($receiverApt, 'sanctum')
            ->postJson('/api/redistribution/requests', [
                'donor_facility_id' => $batch->facility_id,
                'medicine_id' => $batch->medicine_id,
                'batch_id' => $batch->id,
                'requested_qty' => 50,
            ])
            ->assertCreated();

        $reqId = $createRes->json('id');

        $this->actingAs($receiverApt, 'sanctum')
            ->patchJson("/api/redistribution-requests/{$reqId}/cancel", [
                'reason' => 'Kebutuhan sudah terpenuhi dari pengadaan rutin.',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'cancelled');

        $this->assertEquals(0, $batch->fresh()->reserved_qty);
    }

    public function test_closed_provisioning_by_admin_dinkes_only(): void
    {
        $admin = User::where('email', 'dinkes@palung.local')->firstOrFail();
        $apoteker = User::where('email', 'apoteker.tlogosari@palung.local')->firstOrFail();

        // Non-admin forbidden
        $this->actingAs($apoteker, 'sanctum')
            ->getJson('/api/dinkes/users')
            ->assertStatus(403);

        // Admin creates new apoteker
        $createRes = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/dinkes/users', [
                'name' => 'Apt. Sari Dewi',
                'email' => 'apoteker.gayamsari@palung.local',
                'nip_sipa' => 'SIPA-3374/2025/0991',
                'role' => 'apoteker',
                'facility_id' => 4,
                'password' => 'rahasia123',
            ])
            ->assertCreated()
            ->assertJsonPath('must_change_password', true)
            ->assertJsonPath('is_active', true);

        $newUserId = $createRes->json('id');

        // Deactivate user
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/dinkes/users/{$newUserId}/status", [
                'is_active' => false,
            ])
            ->assertOk()
            ->assertJsonPath('is_active', false);

        // Deactivated user cannot login
        $this->postJson('/api/auth/login', [
            'email' => 'apoteker.gayamsari@palung.local',
            'password' => 'rahasia123',
        ])->assertStatus(403);

        // Reactivate user
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/dinkes/users/{$newUserId}/status", [
                'is_active' => true,
            ])
            ->assertOk()
            ->assertJsonPath('is_active', true);
    }

    public function test_reset_demo_passwords_command_repairs_corrupted_password(): void
    {
        DB::table('users')
            ->where('email', 'dinkes@palung.local')
            ->update([
                'password' => Hash::make('wrong-password'),
                'is_active' => false,
            ]);

        $this->postJson('/api/auth/login', [
            'email' => 'dinkes@palung.local',
            'password' => 'palung2027',
        ])->assertStatus(422);

        $this->artisan('palung:reset-demo-passwords')->assertSuccessful();

        $this->postJson('/api/auth/login', [
            'email' => 'dinkes@palung.local',
            'password' => 'palung2027',
        ])->assertOk()
            ->assertJsonStructure(['token', 'user', 'facility']);
    }
}
