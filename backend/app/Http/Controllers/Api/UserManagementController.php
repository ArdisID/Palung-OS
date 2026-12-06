<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Facility;
use App\Models\User;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserManagementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if ($request->user()->role !== 'admin_dinkes') {
            return response()->json(['message' => 'Hanya Admin Dinkes yang dapat mengakses daftar petugas.'], 403);
        }

        $users = User::with('facility')
            ->whereIn('role', ['apoteker', 'kurir'])
            ->orderByDesc('id')
            ->get();

        return response()->json($users);
    }

    public function store(Request $request): JsonResponse
    {
        $actor = $request->user();
        if ($actor->role !== 'admin_dinkes') {
            return response()->json(['message' => 'Hanya Admin Dinkes yang dapat membuat akun petugas.'], 403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:users,email'],
            'nip_sipa' => ['required', 'string', 'min:5', 'max:60'],
            'role' => ['required', 'string', Rule::in(['apoteker', 'kurir'])],
            'facility_id' => ['nullable', 'integer', 'exists:facilities,id'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        $facility = null;
        if ($validated['role'] === 'apoteker') {
            if (empty($validated['facility_id'])) {
                return response()->json(['message' => 'Pilih Puskesmas penempatan untuk Apoteker.'], 422);
            }
            $facility = Facility::where('id', (int) $validated['facility_id'])
                ->where('type', 'puskesmas')
                ->first();
            if (! $facility) {
                return response()->json(['message' => 'Fasilitas penempatan Apoteker harus berupa Puskesmas.'], 422);
            }
        }

        $newUser = User::create([
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'password' => Hash::make($validated['password']),
            'role' => $validated['role'],
            'facility_id' => $validated['role'] === 'apoteker' ? $facility->id : null,
            'nip_sipa' => trim($validated['nip_sipa']),
            'is_active' => true,
            'deactivated_at' => null,
            'provisioned_by' => $actor->id,
            'must_change_password' => true,
            'title' => $validated['role'] === 'apoteker'
                ? 'Apoteker Penanggung Jawab'
                : 'Petugas Distribusi Logistik',
        ]);

        AuditService::log(
            actor: $actor,
            action: 'USER_CREATED',
            entityType: 'users',
            entityId: sprintf('USR-%04d', $newUser->id),
            oldValues: null,
            newValues: [
                'name' => $newUser->name,
                'email' => $newUser->email,
                'role' => $newUser->role,
                'nip_sipa' => $newUser->nip_sipa,
                'facility_id' => $newUser->facility_id,
                'is_active' => true,
                'provisioned_by' => $newUser->provisioned_by,
                'must_change_password' => true,
            ],
            request: $request,
        );

        $newUser->load('facility');

        return response()->json($newUser, 201);
    }

    public function toggleStatus(Request $request, int $id): JsonResponse
    {
        $actor = $request->user();
        if ($actor->role !== 'admin_dinkes') {
            return response()->json(['message' => 'Hanya Admin Dinkes yang dapat mengubah status akun petugas.'], 403);
        }

        $validated = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $target = User::find($id);
        if (! $target) {
            return response()->json(['message' => 'Akun petugas tidak ditemukan.'], 404);
        }

        if ($target->role === 'admin_dinkes') {
            return response()->json(['message' => 'Akun otoritas Admin Dinkes tidak dapat dinonaktifkan dari daftar ini.'], 403);
        }

        $oldValues = [
            'is_active' => (bool) $target->is_active,
            'deactivated_at' => $target->deactivated_at?->toIso8601String(),
        ];

        $isActive = (bool) $validated['is_active'];
        $target->is_active = $isActive;
        $target->deactivated_at = $isActive ? null : now();
        $target->save();

        if (! $isActive) {
            $target->tokens()->delete();
        }

        AuditService::log(
            actor: $actor,
            action: $isActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
            entityType: 'users',
            entityId: sprintf('USR-%04d', $target->id),
            oldValues: $oldValues,
            newValues: [
                'is_active' => $target->is_active,
                'deactivated_at' => $target->deactivated_at?->toIso8601String(),
                'name' => $target->name,
                'email' => $target->email,
                'role' => $target->role,
            ],
            request: $request,
        );

        $target->load('facility');

        return response()->json($target);
    }
}
