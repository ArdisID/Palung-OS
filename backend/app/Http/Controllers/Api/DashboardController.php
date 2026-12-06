<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Facility;
use App\Models\MedicineBatch;
use App\Models\RedistributionRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = MedicineBatch::with(['medicine', 'facility']);
        if ($user->role === 'apoteker' && $user->facility_id) {
            $query->where('facility_id', $user->facility_id);
        }

        $batches = $query->get();

        $criticalCount = $batches->filter(fn (MedicineBatch $b) => $b->health_status === 'kritis')->count();
        $expiringSoonCount = $batches->filter(fn (MedicineBatch $b) => $b->days_left <= 90)->count();

        $activeRedistributions = RedistributionRequest::whereIn('status', ['requested', 'approved', 'in_transit'])
            ->count();

        $completedSavedUnits = (int) RedistributionRequest::where('status', 'completed')
            ->sum('approved_qty');

        return response()->json([
            'criticalCount' => $criticalCount,
            'expiringSoonCount' => $expiringSoonCount,
            'activeRedistributions' => $activeRedistributions,
            'completedSavedUnits' => $completedSavedUnits,
            'totalBatches' => $batches->count(),
        ]);
    }

    public function map(): JsonResponse
    {
        $allBatches = MedicineBatch::with(['medicine', 'facility'])->get();

        $facilities = Facility::where('type', 'puskesmas')
            ->orderBy('id')
            ->get()
            ->map(function (Facility $facility) use ($allBatches) {
                $facBatches = $allBatches->where('facility_id', $facility->id)
                    ->map(fn (MedicineBatch $b) => $b->toEnrichedArray())
                    ->values();

                $criticalCount = $facBatches->where('health_status', 'kritis')->count();
                $warningCount = $facBatches->where('health_status', 'waspada')->count();
                $surplusCount = $facBatches->where('health_status', 'surplus')->count();

                $overallStatus = 'aman';
                if ($criticalCount > 0) {
                    $overallStatus = 'kritis';
                } elseif ($warningCount > 0) {
                    $overallStatus = 'waspada';
                } elseif ($surplusCount > 0) {
                    $overallStatus = 'surplus';
                }

                $lowestDoi = $facBatches->isNotEmpty()
                    ? (int) $facBatches->min('doi')
                    : 0;

                return array_merge($facility->toArray(), [
                    'overall_status' => $overallStatus,
                    'lowest_doi' => $lowestDoi,
                    'critical_count' => $criticalCount,
                    'warning_count' => $warningCount,
                    'surplus_count' => $surplusCount,
                    'batches' => $facBatches->all(),
                ]);
            })
            ->values();

        $activeRoutes = RedistributionRequest::with(['donorFacility', 'receiverFacility', 'medicine'])
            ->whereIn('status', ['requested', 'approved', 'in_transit'])
            ->orderByDesc('created_at')
            ->get()
            ->map(function (RedistributionRequest $req) {
                return array_merge($req->toArray(), [
                    'donor' => $req->donorFacility,
                    'receiver' => $req->receiverFacility,
                    'medicine' => $req->medicine,
                ]);
            })
            ->values();

        return response()->json([
            'facilities' => $facilities,
            'activeRoutes' => $activeRoutes,
        ]);
    }
}
