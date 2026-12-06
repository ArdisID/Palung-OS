<?php

namespace App\Services;

use App\Models\Facility;
use App\Models\Medicine;
use App\Models\MedicineBatch;

class McdsService
{
    public function haversineRoadDistanceKm(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadiusKm = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);

        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLon / 2) ** 2;
        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
        $straightKm = $earthRadiusKm * $c;

        return round($straightKm * 1.3, 1);
    }

    public function estimateTravelMinutes(float $distanceKm): int
    {
        return max(8, (int) round(($distanceKm / 22.0) * 60 + 4));
    }

    public function generateRecommendations(int $receiverFacilityId): array
    {
        $receiver = Facility::find($receiverFacilityId);
        if (! $receiver) {
            return ['recommendations' => [], 'blockedItems' => []];
        }

        $facilities = Facility::all()->keyBy('id');
        $medicines = Medicine::all()->keyBy('id');
        $allBatches = MedicineBatch::all();

        $receiverBatches = $allBatches->where('facility_id', $receiverFacilityId);
        $medicineIds = $receiverBatches->pluck('medicine_id')->unique();

        $recommendations = [];
        $blockedItems = [];

        foreach ($medicineIds as $medicineId) {
            $medicine = $medicines->get($medicineId);
            if (! $medicine) {
                continue;
            }

            $myBatches = $receiverBatches->where('medicine_id', $medicineId);
            $receiverAvailable = $myBatches->sum(fn (MedicineBatch $b) => $b->available_qty);
            $receiverAdu = max(1, (int) $myBatches->max('average_daily_usage'));
            $receiverDoi = (int) floor($receiverAvailable / $receiverAdu);

            // Hard Constraint 1: Kepatuhan Regulasi (Blokir Narkotika/Psikotropika)
            if ($medicine->regulatory_class === 'narkotika_psikotropika' || ! $medicine->is_redistributable) {
                $blockedItems[] = [
                    'medicine' => $medicine,
                    'reason' => 'Golongan Narkotika/Psikotropika (NPP) tunduk pada pelaporan SIPNAP dan dilarang redistribusi lintas-puskesmas.',
                ];
                continue;
            }

            // Rekomendasi dipicu saat DOI penerima <= 14 hari (Kritis atau Waspada)
            if ($receiverDoi > 14) {
                continue;
            }

            $neededQty = max(1, (int) round(30 * $receiverAdu - $receiverAvailable));

            $candidateDonorBatches = $allBatches->filter(
                fn (MedicineBatch $b) => $b->medicine_id === $medicineId && $b->facility_id !== $receiverFacilityId
            );

            foreach ($candidateDonorBatches as $donorBatch) {
                $donorFacility = $facilities->get($donorBatch->facility_id);
                if (! $donorFacility) {
                    continue;
                }

                $scored = $this->scoreCandidate(
                    receiver: $receiver,
                    donorFacility: $donorFacility,
                    medicine: $medicine,
                    donorBatch: $donorBatch,
                    receiverDoi: $receiverDoi,
                    receiverAvailable: $receiverAvailable,
                    neededQty: $neededQty,
                );

                if ($scored !== null) {
                    $recommendations[] = $scored;
                }
            }
        }

        usort($recommendations, fn (array $a, array $b) => $b['finalScore'] <=> $a['finalScore']);

        return [
            'recommendations' => $recommendations,
            'blockedItems' => $blockedItems,
        ];
    }

    public function scoreCandidate(
        Facility $receiver,
        Facility $donorFacility,
        Medicine $medicine,
        MedicineBatch $donorBatch,
        int $receiverDoi,
        int $receiverAvailable,
        int $neededQty,
    ): ?array {
        $donorAvailable = $donorBatch->available_qty;
        $expiryDaysLeft = $donorBatch->days_left;

        // Hard Constraint 2: Umur simpan minimum operasional (> 30 hari)
        if ($expiryDaysLeft <= 30) {
            return null;
        }

        // Hard Constraint 3: Perlindungan Buffer Stock Donor (14 hari x ADU Donor)
        $donorBuffer = 14 * (int) $donorBatch->average_daily_usage;
        $maxDonatableQty = (int) floor($donorAvailable - $donorBuffer);
        if ($maxDonatableQty <= 0) {
            return null;
        }

        $recommendedQty = min($neededQty, $maxDonatableQty);
        if ($recommendedQty <= 0) {
            return null;
        }

        $distanceKm = $this->haversineRoadDistanceKm(
            (float) $donorFacility->latitude,
            (float) $donorFacility->longitude,
            (float) $receiver->latitude,
            (float) $receiver->longitude,
        );
        $estimatedMinutes = $this->estimateTravelMinutes($distanceKm);

        // Faktor 1: Skor Urgensi Penerima (Bobot 35%)
        $urgencyScore = 25;
        if ($receiverDoi <= 3) {
            $urgencyScore = 100;
        } elseif ($receiverDoi <= 7) {
            $urgencyScore = 85;
        } elseif ($receiverDoi <= 14) {
            $urgencyScore = 60;
        }

        // Faktor 2: Skor Risiko Kedaluwarsa Donor (Bobot 30%)
        $expiryRiskScore = 20;
        if ($expiryDaysLeft <= 60) {
            $expiryRiskScore = 100;
        } elseif ($expiryDaysLeft <= 90) {
            $expiryRiskScore = 80;
        } elseif ($expiryDaysLeft <= 180) {
            $expiryRiskScore = 50;
        }

        // Faktor 3: Skor Kapasitas Surplus Donor (Bobot 20%)
        $surplusCapacityScore = min(100, (int) round(($recommendedQty / max(1, $neededQty)) * 100));

        // Faktor 4: Skor Efisiensi Jarak Geografis (Bobot 15%)
        $distanceEfficiencyScore = 30;
        if ($distanceKm <= 5) {
            $distanceEfficiencyScore = 100;
        } elseif ($distanceKm <= 10) {
            $distanceEfficiencyScore = 80;
        } elseif ($distanceKm <= 20) {
            $distanceEfficiencyScore = 55;
        }

        $finalScore = round(
            0.35 * $urgencyScore +
            0.30 * $expiryRiskScore +
            0.20 * $surplusCapacityScore +
            0.15 * $distanceEfficiencyScore,
            1
        );

        $coldChainNote = $medicine->storage_condition === 'cold_chain_2_8c'
            ? ' Wajib pengiriman dengan Cool Box 2-8C.'
            : '';

        $justificationText = sprintf(
            '%s memiliki surplus %d %s di atas stok aman 14 hari, batch %s kedaluwarsa dalam %d hari, berjarak %.1f km (estimasi %d menit).%s',
            $donorFacility->name,
            $maxDonatableQty,
            $medicine->unit,
            $donorBatch->batch_number,
            $expiryDaysLeft,
            $distanceKm,
            $estimatedMinutes,
            $coldChainNote
        );

        return [
            'key' => "{$receiver->id}-{$donorBatch->id}",
            'medicine' => $medicine,
            'donorFacility' => $donorFacility,
            'receiverFacility' => $receiver,
            'donorBatch' => $donorBatch,
            'receiverDoi' => $receiverDoi,
            'receiverAvailable' => $receiverAvailable,
            'neededQty' => $neededQty,
            'maxDonatableQty' => $maxDonatableQty,
            'recommendedQty' => $recommendedQty,
            'expiryDaysLeft' => $expiryDaysLeft,
            'distanceKm' => $distanceKm,
            'estimatedMinutes' => $estimatedMinutes,
            'requiresColdChain' => $medicine->storage_condition === 'cold_chain_2_8c',
            'finalScore' => $finalScore,
            'scoreBreakdown' => [
                'urgency' => $urgencyScore,
                'expiry_risk' => $expiryRiskScore,
                'surplus_capacity' => $surplusCapacityScore,
                'distance_efficiency' => $distanceEfficiencyScore,
            ],
            'justificationText' => $justificationText,
        ];
    }
}
