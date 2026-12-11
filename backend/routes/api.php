<?php

use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CourierController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\MasterDataController;
use App\Http\Controllers\Api\RedistributionController;
use App\Http\Controllers\Api\UserManagementController;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\File;

Route::get('/{any}', function () {
    return File::get(public_path('app.html'));
})->where('any', '^(?!api|sanctum|storage).*$');

// Public endpoints (Closed Provisioning: no /auth/register)
Route::post('/auth/login', [AuthController::class, 'login']);
Route::get('/public/overview', [MasterDataController::class, 'publicOverview']);

Route::middleware('auth:sanctum')->group(function () {
    // Auth & Profile
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::patch('/auth/profile', [AuthController::class, 'updateProfile']);

    // Dashboard
    Route::get('/dashboard/summary', [DashboardController::class, 'summary']);
    Route::get('/dashboard/map', [DashboardController::class, 'map']);

    // Inventory
    Route::get('/inventory/batches', [InventoryController::class, 'index']);
    Route::post('/inventory/batches', [InventoryController::class, 'store']);

    // Redistribution
    Route::get('/redistribution/recommendations', [RedistributionController::class, 'recommendations']);
    Route::get('/redistribution/requests', [RedistributionController::class, 'index']);
    Route::post('/redistribution/requests', [RedistributionController::class, 'store']);
    Route::patch('/redistribution/requests/{id}/respond', [RedistributionController::class, 'respond']);
    Route::patch('/redistribution-requests/{id}/cancel', [RedistributionController::class, 'cancel']);

    // Courier
    Route::get('/courier/deliveries', [CourierController::class, 'index']);
    Route::patch('/courier/deliveries/{id}/pickup', [CourierController::class, 'pickup']);
    Route::post('/courier/deliveries/{id}/complete', [CourierController::class, 'complete']);

    // Audit Logs (Append-only)
    Route::get('/audit-logs', [AuditLogController::class, 'index']);

    // Master Data
    Route::get('/facilities', [MasterDataController::class, 'facilities']);
    Route::get('/medicines', [MasterDataController::class, 'medicines']);

    // Closed Provisioning (Admin Dinkes only)
    Route::get('/dinkes/users', [UserManagementController::class, 'index']);
    Route::post('/dinkes/users', [UserManagementController::class, 'store']);
    Route::patch('/dinkes/users/{id}/status', [UserManagementController::class, 'toggleStatus']);
});
