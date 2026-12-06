<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Medicine extends Model
{
    protected $fillable = [
        'sku_code',
        'generic_name',
        'dosage_form',
        'strength',
        'unit',
        'regulatory_class',
        'storage_condition',
        'is_redistributable',
    ];

    protected function casts(): array
    {
        return [
            'is_redistributable' => 'boolean',
        ];
    }

    public function batches(): HasMany
    {
        return $this->hasMany(MedicineBatch::class);
    }
}
