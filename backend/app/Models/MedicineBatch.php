<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MedicineBatch extends Model
{
    protected $fillable = [
        'facility_id',
        'medicine_id',
        'batch_number',
        'expiry_date',
        'physical_qty',
        'reserved_qty',
        'average_daily_usage',
        'input_source',
        'packaging_image_url',
    ];

    protected function casts(): array
    {
        return [
            'expiry_date' => 'date:Y-m-d',
            'physical_qty' => 'integer',
            'reserved_qty' => 'integer',
            'average_daily_usage' => 'integer',
        ];
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function medicine(): BelongsTo
    {
        return $this->belongsTo(Medicine::class);
    }

    public function getAvailableQtyAttribute(): int
    {
        return max(0, (int) $this->physical_qty - (int) $this->reserved_qty);
    }

    public function getDaysLeftAttribute(): int
    {
        if (! $this->expiry_date) {
            return 0;
        }
        $target = Carbon::parse($this->expiry_date)->startOfDay();
        $today = Carbon::now()->startOfDay();

        return (int) $today->diffInDays($target, false);
    }

    public function getDoiAttribute(): int
    {
        $available = $this->available_qty;
        $adu = (int) $this->average_daily_usage;
        if ($adu <= 0) {
            return $available > 0 ? 999 : 0;
        }

        return (int) floor($available / $adu);
    }

    public function getHealthStatusAttribute(): string
    {
        $doi = $this->doi;
        $daysLeft = $this->days_left;

        if ($doi <= 7) {
            return 'kritis';
        }
        if ($doi <= 14) {
            return 'waspada';
        }
        if ($daysLeft < 90 && $doi > 21) {
            return 'surplus';
        }
        if ($doi > 45) {
            return 'surplus';
        }

        return 'aman';
    }

    public function getExpiryRiskAttribute(): string
    {
        $daysLeft = $this->days_left;
        if ($daysLeft < 60) {
            return 'kritis';
        }
        if ($daysLeft <= 120) {
            return 'waspada';
        }

        return 'aman';
    }

    public function toEnrichedArray(): array
    {
        return [
            'id' => $this->id,
            'facility_id' => $this->facility_id,
            'medicine_id' => $this->medicine_id,
            'batch_number' => $this->batch_number,
            'expiry_date' => $this->expiry_date ? Carbon::parse($this->expiry_date)->format('Y-m-d') : null,
            'physical_qty' => $this->physical_qty,
            'reserved_qty' => $this->reserved_qty,
            'average_daily_usage' => $this->average_daily_usage,
            'input_source' => $this->input_source,
            'packaging_image_url' => $this->packaging_image_url,
            'created_at' => $this->created_at?->format('Y-m-d'),
            'medicine' => $this->medicine,
            'facility' => $this->facility,
            'available_qty' => $this->available_qty,
            'days_left' => $this->days_left,
            'doi' => $this->doi,
            'health_status' => $this->health_status,
            'expiry_risk' => $this->expiry_risk,
        ];
    }
}
