<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $request->merge([
            'email' => strtolower(trim((string) $request->input('email'))),
        ]);

        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:4'],
        ]);

        $email = $validated['email'];
        $user = User::with('facility')->whereRaw('LOWER(email) = ?', [$email])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            Log::warning('Login 422', [
                'email' => $email,
                'user_found' => (bool) $user,
                'password_length' => strlen($validated['password']),
                'hash_valid_format' => $user
                    ? (str_starts_with((string) $user->password, '$2y$')
                        || str_starts_with((string) $user->password, '$2b$')
                        || str_starts_with((string) $user->password, '$argon2'))
                    : false,
                'hash_length' => $user ? strlen((string) $user->password) : 0,
            ]);

            return response()->json([
                'message' => 'Email dinas tidak ditemukan atau kata sandi tidak sesuai.',
            ], 422);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => 'Akun petugas ini telah dinonaktifkan oleh Admin Dinkes. Hubungi Dinas Kesehatan untuk aktivasi ulang.',
            ], 403);
        }

        $token = $user->createToken('palung-web-token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user->makeHidden(['password', 'remember_token', 'facility']),
            'facility' => $user->facility,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Berhasil keluar dari sesi.']);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load('facility');

        return response()->json([
            'user' => $user->makeHidden(['password', 'remember_token', 'facility']),
            'facility' => $user->facility,
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'title' => ['required', 'string', 'max:120'],
            'email' => [
                'required',
                'email',
                'max:160',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'phone' => ['nullable', 'string', 'max:30'],
            'work_shift' => ['nullable', 'string', 'max:60'],
            'avatar_url' => ['nullable', 'string'],
            'avatar_theme' => ['nullable', 'string', 'max:40'],
            'avatar_initials' => ['nullable', 'string', 'max:4'],
        ]);

        $oldValues = [
            'name' => $user->name,
            'title' => $user->title,
            'email' => $user->email,
            'phone' => $user->phone ?: null,
            'work_shift' => $user->work_shift ?: null,
            'avatar_theme' => $user->avatar_theme ?: 'ink_lime',
            'has_custom_avatar' => (bool) $user->avatar_url,
        ];

        $user->update([
            'name' => trim($validated['name']),
            'title' => trim($validated['title']),
            'email' => strtolower(trim($validated['email'])),
            'phone' => isset($validated['phone']) ? trim($validated['phone']) : '',
            'work_shift' => isset($validated['work_shift']) ? trim($validated['work_shift']) : '',
            'avatar_theme' => $validated['avatar_theme'] ?? 'ink_lime',
            'avatar_initials' => isset($validated['avatar_initials'])
                ? strtoupper(substr(trim($validated['avatar_initials']), 0, 2))
                : '',
            'avatar_url' => $validated['avatar_url'] ?? null,
        ]);

        AuditService::log(
            actor: $user,
            action: 'PROFILE_UPDATED',
            entityType: 'users',
            entityId: (string) $user->id,
            oldValues: $oldValues,
            newValues: [
                'name' => $user->name,
                'title' => $user->title,
                'email' => $user->email,
                'phone' => $user->phone ?: null,
                'work_shift' => $user->work_shift ?: null,
                'avatar_theme' => $user->avatar_theme,
                'has_custom_avatar' => (bool) $user->avatar_url,
            ],
            request: $request,
        );

        return response()->json($user->fresh());
    }
}
