<?php

use App\Models\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote')->hourly();

Artisan::command('palung:reset-demo-passwords', function () {
    $demoEmails = [
        'dinkes@palung.local',
        'apoteker.tlogosari@palung.local',
        'apoteker.banyumanik@palung.local',
        'kurir@palung.local',
    ];

    foreach ($demoEmails as $email) {
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();
        if (! $user) {
            $this->warn("User tidak ditemukan: {$email}");
            continue;
        }

        $user->password = Hash::make('palung2027');
        $user->is_active = true;
        $user->deactivated_at = null;
        $user->save();

        $this->info("Reset password OK: {$email}");
    }
})->purpose('Reset kata sandi 4 akun demo PALUNG-OS ke palung2027 dan aktifkan kembali');
