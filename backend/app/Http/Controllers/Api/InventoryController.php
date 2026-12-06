<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MedicineBatch;
use App\Models\StockMovement;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InventoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $facilityId = $request->query('facility_id');

        if ($user->role === 'apoteker' && ! $facilityId) {
            $facilityId = $user->facility_id;
        }

        $query = MedicineBatch::with(['medicine', 'facility']);
        if ($facilityId) {
            $query->where('facility_id', (int) $facilityId);
        }

        $batches = $query->get()
            ->map(fn (MedicineBatch $b) => $b->toEnrichedArray())
            ->sortBy('doi')
            ->values();

        return response()->json($batches);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'facility_id' => ['nullable', 'integer', 'exists:facilities,id'],
            'medicine_id' => ['required', 'integer', 'exists:medicines,id'],
            'batch_number' => ['required', 'string', 'max:80'],
            'expiry_date' => ['required', 'date'],
            'physical_qty' => ['required', 'integer', 'min:1'],
            'average_daily_usage' => ['required', 'integer', 'min:1'],
            'input_source' => ['nullable', 'string', 'in:manual,ocr_verified'],
            'packaging_image_url' => ['nullable', 'string'],
        ]);

        $facilityId = $user->role === 'apoteker'
            ? $user->facility_id
            : ($validated['facility_id'] ?? $user->facility_id);

        if (! $facilityId) {
            return response()->json(['message' => 'Fasilitas penempatan wajib ditentukan.'], 422);
        }

        $batch = DB::transaction(function () use ($validated, $facilityId, $user, $request) {
            $inputSource = $validated['input_source'] ?? 'manual';

            $batch = MedicineBatch::create([
                'facility_id' => $facilityId,
                'medicine_id' => (int) $validated['medicine_id'],
                'batch_number' => strtoupper(trim($validated['batch_number'])),
                'expiry_date' => $validated['expiry_date'],
                'physical_qty' => (int) $validated['physical_qty'],
                'reserved_qty' => 0,
                'average_daily_usage' => (int) $validated['average_daily_usage'],
                'input_source' => $inputSource,
                'packaging_image_url' => $validated['packaging_image_url'] ?? null,
            ]);

            StockMovement::create([
                'batch_id' => $batch->id,
                'facility_id' => $batch->facility_id,
                'movement_type' => 'in_procurement',
                'quantity_change' => $batch->physical_qty,
                'balance_after' => $batch->physical_qty,
                'reference_type' => $batch->input_source,
                'reference_id' => $batch->batch_number,
                'actor_id' => $user->id,
                'created_at' => now(),
            ]);

            AuditService::log(
                actor: $user,
                action: $inputSource === 'ocr_verified'
                    ? 'BATCH_OCR_VERIFIED_CREATED'
                    : 'BATCH_MANUAL_CREATED',
                entityType: 'medicine_batches',
                entityId: $batch->batch_number,
                oldValues: null,
                newValues: [
                    'batch_number' => $batch->batch_number,
                    'expiry_date' => $validated['expiry_date'],
                    'physical_qty' => $batch->physical_qty,
                    'input_source' => $inputSource,
                ],
                request: $request,
            );

            return $batch;
        });

        $batch->load(['medicine', 'facility']);

        return response()->json($batch->toEnrichedArray(), 201);
    }
}
