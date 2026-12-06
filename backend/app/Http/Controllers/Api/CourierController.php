<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Delivery;
use App\Models\MedicineBatch;
use App\Models\RedistributionRequest;
use App\Models\StockMovement;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CourierController extends Controller
{
    public function index(): JsonResponse
    {
        $deliveries = Delivery::with([
            'redistributionRequest.donorFacility',
            'redistributionRequest.receiverFacility',
            'redistributionRequest.medicine',
            'redistributionRequest.batch',
        ])->orderByDesc('id')->get();

        $items = $deliveries->filter(fn (Delivery $d) => $d->redistributionRequest !== null)
            ->map(function (Delivery $delivery) {
                $req = $delivery->redistributionRequest;

                return array_merge($delivery->toArray(), [
                    'request' => $req,
                    'donor' => $req->donorFacility,
                    'receiver' => $req->receiverFacility,
                    'medicine' => $req->medicine,
                    'batch' => $req->batch,
                ]);
            })
            ->values();

        return response()->json($items);
    }

    public function pickup(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        $result = DB::transaction(function () use ($id, $user, $request) {
            $delivery = Delivery::where('id', $id)->lockForUpdate()->first();
            if (! $delivery) {
                return ['error' => 'Tugas pengiriman tidak ditemukan.', 'status' => 404];
            }
            if ($delivery->status !== 'assigned') {
                return ['error' => 'Pengiriman hanya bisa diambil saat berstatus Ditugaskan.', 'status' => 422];
            }

            $delivery->status = 'in_transit';
            $delivery->picked_up_at = now();
            $delivery->save();

            $req = RedistributionRequest::where('id', $delivery->redistribution_id)->lockForUpdate()->first();
            if ($req) {
                $req->status = 'in_transit';
                $req->save();
            }

            AuditService::log(
                actor: $user,
                action: 'DELIVERY_PICKED_UP',
                entityType: 'deliveries',
                entityId: $req?->request_code ?? (string) $delivery->id,
                oldValues: ['status' => 'assigned'],
                newValues: ['status' => 'in_transit', 'picked_up_at' => $delivery->picked_up_at->toIso8601String()],
                request: $request,
            );

            return ['data' => $delivery, 'status' => 200];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['status']);
        }

        return response()->json($result['data']);
    }

    public function complete(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'handover_token' => ['required', 'string'],
            'delivery_notes' => ['nullable', 'string'],
        ]);

        $result = DB::transaction(function () use ($id, $validated, $user, $request) {
            $delivery = Delivery::where('id', $id)->lockForUpdate()->first();
            if (! $delivery) {
                return ['error' => 'Tugas pengiriman tidak ditemukan.', 'status' => 404];
            }
            if ($delivery->status !== 'in_transit') {
                return ['error' => 'Konfirmasi serah terima hanya berlaku untuk pengiriman Dalam Perjalanan.', 'status' => 422];
            }
            if (trim($validated['handover_token']) !== $delivery->handover_token) {
                return ['error' => 'Kode serah terima 6-digit tidak cocok dengan token Apoteker penerima.', 'status' => 422];
            }

            $req = RedistributionRequest::where('id', $delivery->redistribution_id)->lockForUpdate()->first();
            if (! $req) {
                return ['error' => 'Data permintaan redistribusi terkait tidak ditemukan.', 'status' => 404];
            }

            $donorBatch = MedicineBatch::where('id', $req->batch_id)->lockForUpdate()->first();
            if (! $donorBatch) {
                return ['error' => 'Batch donor tidak ditemukan.', 'status' => 404];
            }

            $qty = (int) ($req->approved_qty ?? $req->requested_qty);
            $prevDonorPhysical = $donorBatch->physical_qty;

            $donorBatch->physical_qty = max(0, $donorBatch->physical_qty - $qty);
            $donorBatch->reserved_qty = max(0, $donorBatch->reserved_qty - $qty);
            $donorBatch->save();

            $existingReceiverBatch = MedicineBatch::where('facility_id', $req->receiver_facility_id)
                ->where('medicine_id', $req->medicine_id)
                ->where('batch_number', $donorBatch->batch_number)
                ->lockForUpdate()
                ->first();

            if ($existingReceiverBatch) {
                $existingReceiverBatch->physical_qty += $qty;
                $existingReceiverBatch->save();
                $receiverBalanceAfter = $existingReceiverBatch->available_qty;
            } else {
                $receiverSample = MedicineBatch::where('facility_id', $req->receiver_facility_id)
                    ->where('medicine_id', $req->medicine_id)
                    ->first();

                MedicineBatch::create([
                    'facility_id' => $req->receiver_facility_id,
                    'medicine_id' => $req->medicine_id,
                    'batch_number' => $donorBatch->batch_number,
                    'expiry_date' => $donorBatch->expiry_date,
                    'physical_qty' => $qty,
                    'reserved_qty' => 0,
                    'average_daily_usage' => $receiverSample?->average_daily_usage ?? 10,
                    'input_source' => 'redistribution',
                    'packaging_image_url' => null,
                ]);
                $receiverBalanceAfter = $qty;
            }

            $delivery->status = 'delivered';
            $delivery->delivered_at = now();
            if (! empty(trim((string) ($validated['delivery_notes'] ?? '')))) {
                $delivery->delivery_notes = trim($validated['delivery_notes']);
            }
            $delivery->save();

            $req->status = 'completed';
            $req->save();

            StockMovement::create([
                'batch_id' => $donorBatch->id,
                'facility_id' => $req->donor_facility_id,
                'movement_type' => 'transfer_out',
                'quantity_change' => -$qty,
                'balance_after' => $donorBatch->available_qty,
                'reference_type' => 'redistribution_request',
                'reference_id' => $req->request_code,
                'actor_id' => $user->id,
                'created_at' => now(),
            ]);

            StockMovement::create([
                'batch_id' => $donorBatch->id,
                'facility_id' => $req->receiver_facility_id,
                'movement_type' => 'transfer_in',
                'quantity_change' => $qty,
                'balance_after' => $receiverBalanceAfter,
                'reference_type' => 'redistribution_request',
                'reference_id' => $req->request_code,
                'actor_id' => $user->id,
                'created_at' => now(),
            ]);

            AuditService::log(
                actor: $user,
                action: 'DELIVERY_COMPLETED',
                entityType: 'redistribution_requests',
                entityId: $req->request_code,
                oldValues: ['status' => 'in_transit', 'donor_physical_qty' => $prevDonorPhysical],
                newValues: [
                    'status' => 'completed',
                    'donor_physical_qty' => $donorBatch->physical_qty,
                    'transferred_qty' => $qty,
                    'handover_verified' => true,
                ],
                request: $request,
            );

            return ['data' => $delivery, 'status' => 200];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['status']);
        }

        return response()->json($result['data']);
    }
}
