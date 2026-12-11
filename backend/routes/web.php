<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

// Tangani halaman utama '/' sekaligus semua route halaman React SPA
Route::get('/{any?}', function () {
    return File::get(public_path('app.html'));
})->where('any', '^(?!api|sanctum|storage).*$');
