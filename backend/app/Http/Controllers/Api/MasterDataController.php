<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Facility;
use App\Models\Medicine;
use App\Models\MedicineBatch;
use App\Models\RedistributionRequest;
use Illuminate\Http\JsonResponse;

class MasterDataController extends Controller
{
    public function facilities(): JsonResponse
    {
        return response()->json(Facility::orderBy('id')->get());
    }

    public function medicines(): JsonResponse
    {
        return response()->json(Medicine::orderBy('id')->get());
    }

    public function publicOverview(): JsonResponse
    {
        return response()->json([
            'facilities' => Facility::orderBy('id')->get(),
            'medicines' => Medicine::orderBy('id')->get(),
            'medicineBatches' => MedicineBatch::orderBy('id')->get(),
            'redistributionRequests' => RedistributionRequest::orderByDesc('created_at')->get(),
            'auditCount' => AuditLog::count(),
        ]);
    }
}
