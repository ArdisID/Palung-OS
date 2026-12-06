<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Delivery;
use App\Models\Facility;
use App\Models\Medicine;
use App\Models\MedicineBatch;
use App\Models\RedistributionRequest;
use App\Models\StockMovement;
use App\Models\User;
use App\Services\AuditService;
use App\Services\McdsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RedistributionController extends Controller
{
    public function __construct(private readonly McdsService $mcds)
    {
    }

    public function recommendations(Request $request): JsonResponse
    {
        $user = $request->user();
        $facilityId = (int) ($request->query('facility_id') ?: $user->facility_id);

        return response()->json($this->mcds->generateRecommendations($facilityId));
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = RedistributionRequest::with([
            'donorFacility',
            'receiverFacility',
            'medicine',
            'batch',
            'delivery.courier',
            'requestedByUser',
            'approvedByUser',
        ])->orderByDesc('created_at');

        if ($user->role === 'apoteker' && $user->facility_id) {
            $fid = $user->facility_id;
            $query->where(function ($q) use ($fid) {
                $q->where('donor_facility_id', $fid)
                    ->orWhere('receiver_facility_id', $fid);
            });
        }

        $items = $query->get()->map(function (RedistributionRequest $req) {
            return array_merge($req->toArray(), [
                'donor' => $req->donorFacility,
                'receiver' => $req->receiverFacility,
                'medicine' => $req->medicine,
                'batch' => $req->batch,
                'delivery' => $req->delivery,
                'courier' => $req->delivery?->courier?->makeHidden(['password', 'remember_token']),
                'requested_by_name' => $req->requestedByUser?->name ?? 'Apoteker Penanggung Jawab',
                'approved_by_name' => $req->approvedByUser?->name ?? 'Apoteker Penanggung Jawab',
            ]);
        })->values();

        return response()->json($items);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'donor_facility_id' => ['required', 'integer', 'exists:facilities,id'],
            'medicine_id' => ['required', 'integer', 'exists:medicines,id'],
            'batch_id' => ['required', 'integer', 'exists:medicine_batches,id'],
            'requested_qty' => ['required', 'integer', 'min:1'],
        ]);

        if (! $user->facility_id) {
            return response()->json(['message' => 'Akun tidak memiliki fasilitas penerima.'], 422);
        }

        $medicine = Medicine::findOrFail($validated['medicine_id']);
        if ($medicine->regulatory_class === 'narkotika_psikotropika' || ! $medicine->is_redistributable) {
            return response()->json([
                'message' => 'Golongan Narkotika/Psikotropika (NPP) dilarang untuk redistribusi lintas-puskesmas.',
            ], 422);
        }

        $result = DB::transaction(function () use ($validated, $user, $medicine, $request) {
            $batch = MedicineBatch::where('id', $validated['batch_id'])
                ->lockForUpdate()
                ->first();

            if (! $batch) {
                return ['error' => 'Batch donor tidak ditemukan.', 'status' => 404];
            }

            $requestedQty = (int) $validated['requested_qty'];
            $oldReserved = (int) $batch->reserved_qty;
            $available = $batch->available_qty;

            if ($requestedQty <= 0 || $requestedQty > $available) {
                return ['error' => 'Jumlah pengajuan melebihi stok tersedia saat ini.', 'status' => 422];
            }

            $donor = Facility::findOrFail($validated['donor_facility_id']);
            $receiver = Facility::findOrFail($user->facility_id);

            $receiverBatches = MedicineBatch::where('facility_id', $receiver->id)
                ->where('medicine_id', $medicine->id)
                ->get();
            $receiverAvailable = $receiverBatches->sum(fn (MedicineBatch $b) => $b->available_qty);
            $receiverAdu = max(1, (int) $receiverBatches->max('average_daily_usage'));
            $receiverDoi = (int) floor($receiverAvailable / $receiverAdu);
            $neededQty = max(1, (int) round(30 * $receiverAdu - $receiverAvailable));

            $scored = $this->mcds->scoreCandidate(
                receiver: $receiver,
                donorFacility: $donor,
                medicine: $medicine,
                donorBatch: $batch,
                receiverDoi: $receiverDoi,
                receiverAvailable: $receiverAvailable,
                neededQty: $neededQty,
            );

            $distanceKm = $scored['distanceKm'] ?? $this->mcds->haversineRoadDistanceKm(
                (float) $donor->latitude,
                (float) $donor->longitude,
                (float) $receiver->latitude,
                (float) $receiver->longitude,
            );
            $estimatedMinutes = $scored['estimatedMinutes'] ?? $this->mcds->estimateTravelMinutes($distanceKm);

            $batch->reserved_qty = $oldReserved + $requestedQty;
            $batch->save();

            $nextSeq = (RedistributionRequest::max('id') ?? 0) + 1;
            $requestCode = sprintf('RDT-%s-%04d', date('Y'), $nextSeq);

            $req = RedistributionRequest::create([
                'request_code' => $requestCode,
                'donor_facility_id' => $donor->id,
                'receiver_facility_id' => $receiver->id,
                'medicine_id' => $medicine->id,
                'batch_id' => $batch->id,
                'requested_qty' => $requestedQty,
                'approved_qty' => null,
                'recommendation_score' => $scored['finalScore'] ?? 75.0,
                'score_breakdown' => $scored['scoreBreakdown'] ?? [
                    'urgency' => 75,
                    'expiry_risk' => 50,
                    'surplus_capacity' => 80,
                    'distance_efficiency' => 80,
                ],
                'justification_text' => $scored['justificationText']
                    ?? "Pengajuan redistribusi dari {$donor->name} ke {$receiver->name}.",
                'distance_km' => $distanceKm,
                'estimated_minutes' => $estimatedMinutes,
                'status' => 'requested',
                'requested_by' => $user->id,
            ]);

            StockMovement::create([
                'batch_id' => $batch->id,
                'facility_id' => $batch->facility_id,
                'movement_type' => 'reserve_lock',
                'quantity_change' => -$requestedQty,
                'balance_after' => $batch->available_qty,
                'reference_type' => 'redistribution_request',
                'reference_id' => $requestCode,
                'actor_id' => $user->id,
                'created_at' => now(),
            ]);

            AuditService::log(
                actor: $user,
                action: 'REDISTRIBUTION_REQUESTED',
                entityType: 'redistribution_requests',
                entityId: $requestCode,
                oldValues: ['reserved_qty' => $oldReserved, 'available_qty' => $available],
                newValues: [
                    'reserved_qty' => $batch->reserved_qty,
                    'available_qty' => $batch->available_qty,
                    'status' => 'requested',
                ],
                request: $request,
            );

            return ['data' => $req, 'status' => 201];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['status']);
        }

        return response()->json($result['data'], 201);
    }

    public function respond(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'decision' => ['required', 'string', 'in:approve,reject'],
            'approved_qty' => ['nullable', 'integer', 'min:1'],
            'rejection_reason' => ['nullable', 'string'],
        ]);

        $result = DB::transaction(function () use ($id, $validated, $user, $request) {
            $req = RedistributionRequest::where('id', $id)->lockForUpdate()->first();
            if (! $req) {
                return ['error' => 'Permintaan redistribusi tidak ditemukan.', 'status' => 404];
            }
            if ($req->status !== 'requested') {
                return ['error' => 'Status permintaan sudah diproses sebelumnya.', 'status' => 422];
            }

            $batch = MedicineBatch::where('id', $req->batch_id)->lockForUpdate()->first();
            if (! $batch) {
                return ['error' => 'Batch obat terkait tidak ditemukan.', 'status' => 404];
            }

            $medicine = Medicine::find($req->medicine_id);

            if ($validated['decision'] === 'reject') {
                $reason = trim((string) ($validated['rejection_reason'] ?? ''));
                if (strlen($reason) < 5) {
                    return ['error' => 'Alasan penolakan wajib diisi minimal 5 karakter.', 'status' => 422];
                }

                $prevReserved = $batch->reserved_qty;
                $batch->reserved_qty = max(0, $batch->reserved_qty - $req->requested_qty);
                $batch->save();

                $req->status = 'rejected';
                $req->rejection_reason = $reason;
                $req->approved_by = $user->id;
                $req->save();

                StockMovement::create([
                    'batch_id' => $batch->id,
                    'facility_id' => $batch->facility_id,
                    'movement_type' => 'reserve_release',
                    'quantity_change' => $req->requested_qty,
                    'balance_after' => $batch->available_qty,
                    'reference_type' => 'redistribution_request',
                    'reference_id' => $req->request_code,
                    'actor_id' => $user->id,
                    'created_at' => now(),
                ]);

                AuditService::log(
                    actor: $user,
                    action: 'REDISTRIBUTION_REJECTED',
                    entityType: 'redistribution_requests',
                    entityId: $req->request_code,
                    oldValues: ['status' => 'requested', 'reserved_qty' => $prevReserved],
                    newValues: [
                        'status' => 'rejected',
                        'reserved_qty' => $batch->reserved_qty,
                        'rejection_reason' => $reason,
                    ],
                    request: $request,
                );

                return ['data' => $req, 'status' => 200];
            }

            $finalApprovedQty = (int) ($validated['approved_qty'] ?? $req->requested_qty);
            if ($finalApprovedQty <= 0 || $finalApprovedQty > $req->requested_qty) {
                return ['error' => 'Jumlah yang disetujui harus antara 1 dan jumlah pengajuan.', 'status' => 422];
            }

            $releasedDiff = $req->requested_qty - $finalApprovedQty;
            if ($releasedDiff > 0) {
                $batch->reserved_qty = max(0, $batch->reserved_qty - $releasedDiff);
                $batch->save();

                StockMovement::create([
                    'batch_id' => $batch->id,
                    'facility_id' => $batch->facility_id,
                    'movement_type' => 'reserve_release',
                    'quantity_change' => $releasedDiff,
                    'balance_after' => $batch->available_qty,
                    'reference_type' => 'redistribution_request',
                    'reference_id' => $req->request_code,
                    'actor_id' => $user->id,
                    'created_at' => now(),
                ]);
            }

            $req->status = 'approved';
            $req->approved_qty = $finalApprovedQty;
            $req->approved_by = $user->id;
            $req->save();

            $courier = User::where('role', 'kurir')->where('is_active', true)->first();
            $requiresColdChain = $medicine?->storage_condition === 'cold_chain_2_8c';
            $token = (string) random_int(100000, 999999);

            $delivery = Delivery::create([
                'redistribution_id' => $req->id,
                'courier_id' => $courier?->id,
                'handover_token' => $token,
                'requires_cold_chain' => $requiresColdChain,
                'delivery_notes' => $requiresColdChain
                    ? 'Wajib Cool Box 2-8 derajat Celcius selama transit.'
                    : 'Pastikan kemasan tersegel utuh saat serah terima.',
                'status' => 'assigned',
            ]);

            AuditService::log(
                actor: $user,
                action: 'REDISTRIBUTION_APPROVED',
                entityType: 'redistribution_requests',
                entityId: $req->request_code,
                oldValues: ['status' => 'requested', 'approved_qty' => null],
                newValues: [
                    'status' => 'approved',
                    'approved_qty' => $finalApprovedQty,
                    'courier_assigned' => $courier?->name ?? 'Petugas Logistik',
                ],
                request: $request,
            );

            return ['data' => ['request' => $req, 'delivery' => $delivery], 'status' => 200];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['status']);
        }

        return response()->json($result['data'], $result['status']);
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5'],
        ]);

        $result = DB::transaction(function () use ($id, $validated, $user, $request) {
            $req = RedistributionRequest::where('id', $id)->lockForUpdate()->first();
            if (! $req) {
                return ['error' => 'Pengajuan redistribusi tidak ditemukan.', 'status' => 404];
            }
            if (! in_array($req->status, ['requested', 'approved'], true)) {
                return [
                    'error' => 'Pengajuan hanya dapat dibatalkan saat berstatus Menunggu Donor atau Siap Dijemput (sebelum diambil kurir).',
                    'status' => 422,
                ];
            }

            $batch = MedicineBatch::where('id', $req->batch_id)->lockForUpdate()->first();
            if (! $batch) {
                return ['error' => 'Batch obat terkait tidak ditemukan.', 'status' => 404];
            }

            $releaseQty = $req->status === 'approved'
                ? (int) ($req->approved_qty ?? $req->requested_qty)
                : (int) $req->requested_qty;

            $prevReserved = $batch->reserved_qty;
            $batch->reserved_qty = max(0, $batch->reserved_qty - $releaseQty);
            $batch->save();

            $oldStatus = $req->status;
            $reason = trim($validated['reason']);

            $req->status = 'cancelled';
            $req->cancellation_reason = $reason;
            $req->cancelled_by = $user->id;
            $req->cancelled_at = now();
            $req->save();

            $delivery = Delivery::where('redistribution_id', $req->id)->first();
            $prevDeliveryStatus = $delivery?->status;
            if ($delivery) {
                $delivery->status = 'cancelled';
                $delivery->save();
            }

            StockMovement::create([
                'batch_id' => $batch->id,
                'facility_id' => $batch->facility_id,
                'movement_type' => 'reserve_release',
                'quantity_change' => $releaseQty,
                'balance_after' => $batch->available_qty,
                'reference_type' => 'redistribution_request',
                'reference_id' => $req->request_code,
                'actor_id' => $user->id,
                'created_at' => now(),
            ]);

            AuditService::log(
                actor: $user,
                action: 'REDISTRIBUTION_CANCELLED',
                entityType: 'redistribution_requests',
                entityId: $req->request_code,
                oldValues: [
                    'status' => $oldStatus,
                    'reserved_qty' => $prevReserved,
                    'delivery_status' => $prevDeliveryStatus,
                ],
                newValues: [
                    'status' => 'cancelled',
                    'reserved_qty' => $batch->reserved_qty,
                    'released_qty' => $releaseQty,
                    'delivery_status' => $delivery ? 'cancelled' : null,
                    'cancellation_reason' => $reason,
                ],
                request: $request,
            );

            return ['data' => $req, 'status' => 200];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['status']);
        }

        return response()->json($result['data']);
    }
}
