import {
  computeDOI,
  daysToExpiry,
  estimateTravelMinutes,
  haversineRoadDistanceKm,
} from '@/lib/utils'

/**
 * Mesin algoritma Multi-Criteria Decision Scoring (MCDS) sesuai PRD Bab 15.
 * Menjalankan hard-constraint SOP filter lalu menghitung 4 bobot kriteria deterministik.
 */
export function generateRedistributionRecommendations({
  receiverFacilityId,
  facilities,
  medicines,
  batches,
}) {
  const receiver = facilities.find((f) => f.id === receiverFacilityId)
  if (!receiver) return { recommendations: [], blockedItems: [] }

  const receiverBatches = batches.filter((b) => b.facility_id === receiverFacilityId)
  const medicineIds = [...new Set(receiverBatches.map((b) => b.medicine_id))]

  const recommendations = []
  const blockedItems = []

  for (const medicineId of medicineIds) {
    const medicine = medicines.find((m) => m.id === medicineId)
    if (!medicine) continue

    const myBatches = receiverBatches.filter((b) => b.medicine_id === medicineId)
    const receiverAvailable = myBatches.reduce(
      (sum, b) => sum + Math.max(0, b.physical_qty - b.reserved_qty),
      0,
    )
    const receiverAdu = Math.max(
      1,
      ...myBatches.map((b) => b.average_daily_usage || 0),
    )
    const receiverDoi = computeDOI(receiverAvailable, receiverAdu)

    // Hard Constraint 1: Kepatuhan Regulasi (Blokir Narkotika/Psikotropika)
    if (medicine.regulatory_class === 'narkotika_psikotropika' || !medicine.is_redistributable) {
      blockedItems.push({
        medicine,
        reason: 'Golongan Narkotika/Psikotropika (NPP) tunduk pada pelaporan SIPNAP dan dilarang redistribusi lintas-puskesmas.',
      })
      continue
    }

    // Rekomendasi dipicu saat DOI penerima <= 14 hari (Kritis atau Waspada)
    if (receiverDoi > 14) continue

    const neededQty = Math.max(1, Math.round(30 * receiverAdu - receiverAvailable))

    const candidateDonorBatches = batches.filter(
      (b) => b.medicine_id === medicineId && b.facility_id !== receiverFacilityId,
    )

    for (const donorBatch of candidateDonorBatches) {
      const donorFacility = facilities.find((f) => f.id === donorBatch.facility_id)
      if (!donorFacility) continue

      const donorAvailable = Math.max(0, donorBatch.physical_qty - donorBatch.reserved_qty)
      const expiryDaysLeft = daysToExpiry(donorBatch.expiry_date)

      // Hard Constraint 2: Umur simpan minimum operasional (> 30 hari)
      if (expiryDaysLeft <= 30) continue

      // Hard Constraint 3: Perlindungan Buffer Stock Donor (14 hari x ADU Donor)
      const donorBuffer = 14 * donorBatch.average_daily_usage
      const maxDonatableQty = Math.floor(donorAvailable - donorBuffer)
      if (maxDonatableQty <= 0) continue

      const recommendedQty = Math.min(neededQty, maxDonatableQty)
      if (recommendedQty <= 0) continue

      const distanceKm = haversineRoadDistanceKm(
        donorFacility.latitude,
        donorFacility.longitude,
        receiver.latitude,
        receiver.longitude,
      )
      const estimatedMinutes = estimateTravelMinutes(distanceKm)

      // Faktor 1: Skor Urgensi Penerima (Bobot 35%)
      let urgencyScore = 25
      if (receiverDoi <= 3) urgencyScore = 100
      else if (receiverDoi <= 7) urgencyScore = 85
      else if (receiverDoi <= 14) urgencyScore = 60

      // Faktor 2: Skor Risiko Kedaluwarsa Donor (Bobot 30%)
      let expiryRiskScore = 20
      if (expiryDaysLeft <= 60) expiryRiskScore = 100
      else if (expiryDaysLeft <= 90) expiryRiskScore = 80
      else if (expiryDaysLeft <= 180) expiryRiskScore = 50

      // Faktor 3: Skor Kapasitas Surplus Donor (Bobot 20%)
      const surplusCapacityScore = Math.min(
        100,
        Math.round((recommendedQty / neededQty) * 100),
      )

      // Faktor 4: Skor Efisiensi Jarak Geografis (Bobot 15%)
      let distanceEfficiencyScore = 30
      if (distanceKm <= 5) distanceEfficiencyScore = 100
      else if (distanceKm <= 10) distanceEfficiencyScore = 80
      else if (distanceKm <= 20) distanceEfficiencyScore = 55

      const finalScore = Number(
        (
          0.35 * urgencyScore +
          0.3 * expiryRiskScore +
          0.2 * surplusCapacityScore +
          0.15 * distanceEfficiencyScore
        ).toFixed(1),
      )

      const coldChainNote =
        medicine.storage_condition === 'cold_chain_2_8c'
          ? ' Wajib pengiriman dengan Cool Box 2-8C.'
          : ''

      const justificationText =
        `${donorFacility.name} memiliki surplus ${maxDonatableQty} ${medicine.unit} di atas stok aman 14 hari, ` +
        `batch ${donorBatch.batch_number} kedaluwarsa dalam ${expiryDaysLeft} hari, ` +
        `berjarak ${distanceKm} km (estimasi ${estimatedMinutes} menit).${coldChainNote}`

      recommendations.push({
        key: `${receiverFacilityId}-${donorBatch.id}`,
        medicine,
        donorFacility,
        receiverFacility: receiver,
        donorBatch,
        receiverDoi,
        receiverAvailable,
        neededQty,
        maxDonatableQty,
        recommendedQty,
        expiryDaysLeft,
        distanceKm,
        estimatedMinutes,
        requiresColdChain: medicine.storage_condition === 'cold_chain_2_8c',
        finalScore,
        scoreBreakdown: {
          urgency: urgencyScore,
          expiry_risk: expiryRiskScore,
          surplus_capacity: surplusCapacityScore,
          distance_efficiency: distanceEfficiencyScore,
        },
        justificationText,
      })
    }
  }

  recommendations.sort((a, b) => b.finalScore - a.finalScore)
  return { recommendations, blockedItems }
}
