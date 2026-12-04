import { clsx } from 'clsx'
import { differenceInDays, format, parseISO } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export function formatDateID(dateStr) {
  if (!dateStr) return '-'
  try {
    const parsed = typeof dateStr === 'string' ? parseISO(dateStr) : dateStr
    return format(parsed, 'dd MMM yyyy', { locale: idLocale })
  } catch {
    return String(dateStr)
  }
}

export function formatDateTimeID(dateStr) {
  if (!dateStr) return '-'
  try {
    const parsed = typeof dateStr === 'string' ? parseISO(dateStr) : dateStr
    return format(parsed, 'dd MMM yyyy, HH:mm', { locale: idLocale })
  } catch {
    return String(dateStr)
  }
}

export function daysToExpiry(expiryDate) {
  if (!expiryDate) return 0
  const target = typeof expiryDate === 'string' ? parseISO(expiryDate) : expiryDate
  return differenceInDays(target, new Date())
}

export function computeDOI(availableQty, averageDailyUsage) {
  if (!averageDailyUsage || averageDailyUsage <= 0) {
    return availableQty > 0 ? 999 : 0
  }
  return Math.floor(availableQty / averageDailyUsage)
}

/**
 * Klasifikasi kesehatan stok sesuai PRD FR-02:
 * Kritis (<= 7 hari), Waspada (8-14 hari), Aman (15-45 hari), Surplus (> 45 hari atau batch hampir expired).
 */
export function classifyStockHealth(doi, minExpiryDays = null) {
  if (doi <= 7) return 'kritis'
  if (doi <= 14) return 'waspada'
  if (minExpiryDays !== null && minExpiryDays < 90 && doi > 21) return 'surplus'
  if (doi > 45) return 'surplus'
  return 'aman'
}

export function classifyExpiryRisk(daysLeft) {
  if (daysLeft < 60) return 'kritis'
  if (daysLeft <= 120) return 'waspada'
  return 'aman'
}

/**
 * Menghitung jarak darat estimasi menggunakan formula Haversine dengan faktor koreksi 1.3x (PRD Bab 15).
 */
export function haversineRoadDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  const straightKm = R * c
  return Number((straightKm * 1.3).toFixed(1))
}

export function estimateTravelMinutes(distanceKm) {
  // Estimasi kecepatan rata-rata kurir antar-kecamatan 22 km/jam + waktu serah terima 4 menit
  return Math.max(8, Math.round((distanceKm / 22) * 60 + 4))
}

export const STATUS_META = {
  kritis: {
    label: 'Kritis',
    textClass: 'text-status-critical',
    bgClass: 'bg-status-critical-bg',
    borderClass: 'border-status-critical-border',
    hex: '#B91C1C',
  },
  waspada: {
    label: 'Waspada',
    textClass: 'text-status-warning',
    bgClass: 'bg-status-warning-bg',
    borderClass: 'border-status-warning-border',
    hex: '#B45309',
  },
  aman: {
    label: 'Aman',
    textClass: 'text-status-safe',
    bgClass: 'bg-status-safe-bg',
    borderClass: 'border-status-safe-border',
    hex: '#047857',
  },
  surplus: {
    label: 'Surplus',
    textClass: 'text-status-surplus',
    bgClass: 'bg-status-surplus-bg',
    borderClass: 'border-status-surplus-border',
    hex: '#1D4ED8',
  },
}
