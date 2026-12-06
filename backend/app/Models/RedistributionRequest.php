<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class RedistributionRequest extends Model
{
    protected $fillable = [
        'request_code',
        'donor_facility_id',
        'receiver_facility_id',
        'medicine_id',
        'batch_id',
        'requested_qty',
        'approved_qty',
        'recommendation_score',
        'score_breakdown',
        'justification_text',
        'distance_km',
        'estimated_minutes',
        'status',
        'rejection_reason',
        'cancellation_reason',
        'cancelled_by',
        'cancelled_at',
        'requested_by',
        'approved_by',
    ];

    protected function casts(): array
    {
        return [
            'requested_qty' => 'integer',
            'approved_qty' => 'integer',
            'recommendation_score' => 'float',
            'score_breakdown' => 'array',
            'distance_km' => 'float',
            'estimated_minutes' => 'integer',
            'cancelled_at' => 'datetime',
        ];
    }

    public function donorFacility(): BelongsTo
    {
        return $this->belongsTo(Facility::class, 'donor_facility_id');
    }

    public function receiverFacility(): BelongsTo
    {
        return $this->belongsTo(Facility::class, 'receiver_facility_id');
    }

    public function medicine(): BelongsTo
    {
        return $this->belongsTo(Medicine::class);
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(MedicineBatch::class, 'batch_id');
    }

    public function delivery(): HasOne
    {
        return $this->hasOne(Delivery::class, 'redistribution_id');
    }

    public function requestedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function approvedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function cancelledByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by');
    }
}
