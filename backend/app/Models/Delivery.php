<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Delivery extends Model
{
    protected $fillable = [
        'redistribution_id',
        'courier_id',
        'handover_token',
        'requires_cold_chain',
        'picked_up_at',
        'delivered_at',
        'delivery_notes',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'requires_cold_chain' => 'boolean',
            'picked_up_at' => 'datetime',
            'delivered_at' => 'datetime',
        ];
    }

    public function redistributionRequest(): BelongsTo
    {
        return $this->belongsTo(RedistributionRequest::class, 'redistribution_id');
    }

    public function courier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'courier_id');
    }
}
