import {
  Activity,
  ArrowRight,
  Clock,
  FileCheck2,
  Lock,
  Menu,
  PackageCheck,
  ShieldCheck,
  ThermometerSnowflake,
  Truck,
  X,
} from 'lucide-react'
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion'
import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { Link } from 'react-router-dom'
import aerialNetworkImg from '@/assets/landing-aerial-network.jpg'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { PalungLogoMark } from '@/components/ui/BrandMark'
import { Button } from '@/components/ui/Button'
import { cn, daysToExpiry, STATUS_META } from '@/lib/utils'
import { INITIAL_SEED } from '@/mock/seedData'

const SemarangNetwork3D = lazy(() => import('./SemarangNetwork3D'))

const CALM_EASE = [0.22, 1, 0.36, 1]
const ARCHITECTURAL_EASE = [0.16, 1, 0.36, 1]

const NAV_ITEMS = [
  { id: 'jaringan-3d', label: 'Jaringan 3D', href: '#jaringan-3d' },
  { id: 'core-tech', label: 'Alur SOP', href: '#core-tech' },
  { id: 'dokumentasi-sop', label: 'Keamanan', href: '#dokumentasi-sop' },
]

const SOP_STEPS = [
  {
    num: '01',
    id: 'doi',
    title: 'Deteksi DOI \u2264 7 Hari',
    summary:
      'Menghitung sisa hari pakai tiap batch berdasarkan pemakaian harian rata-rata (ADU).',
  },
  {
    num: '02',
    id: 'mcds',
    title: 'Empat Bobot MCDS',
    summary:
      'Menyusun peringkat kandidat donor deterministik sambil menjaga cadangan 14 hari unit pengirim.',
  },
  {
    num: '03',
    id: 'token',
    title: 'Serah Terima Token 6-Digit',
    summary:
      'Mengunci stok secara atomik hingga kurir mencocokkan token penerima dan mutasi tercatat permanen.',
  },
]

const VALUE_PILLARS = [
  {
    id: 'buffer',
    num: '01',
    title: 'Buffer Donor 14 Hari',
    subtitle: 'Menjaga unit pengirim tidak ikut mengalami kekosongan pascastok terkirim.',
  },
  {
    id: 'mcds',
    num: '02',
    title: 'Skor MCDS Deterministik',
    subtitle: 'Pembobotan objektif urgensi penerima, risiko kedaluwarsa, surplus, dan jarak tempuh.',
  },
  {
    id: 'token',
    num: '03',
    title: 'Serah Terima Token 6-Digit',
    subtitle: 'Validasi serah terima di lokasi dan pencatatan riwayat perubahan stok permanen.',
  },
]

const ORBITAL_ITEMS = [
  {
    id: 'shield',
    label: 'Blokir regulasi NPP',
    icon: ShieldCheck,
    posClass: 'md:left-[4%] md:top-[22%]',
    depth: 18,
  },
  {
    id: 'cold',
    label: 'Rantai dingin 2-8C',
    icon: ThermometerSnowflake,
    posClass: 'md:left-[18%] md:top-[-4px]',
    depth: -14,
  },
  {
    id: 'truck',
    label: 'Kurir lintas unit',
    icon: Truck,
    posClass: 'md:right-[18%] md:top-[-4px]',
    depth: 16,
  },
  {
    id: 'package',
    label: 'Kunci stok atomik',
    icon: PackageCheck,
    posClass: 'md:right-[4%] md:top-[22%]',
    depth: -18,
  },
  {
    id: 'activity',
    label: 'Pemantauan DOI harian',
    icon: Activity,
    posClass: 'md:left-[6%] md:bottom-[6%]',
    depth: -16,
  },
  {
    id: 'audit',
    label: 'Ekspor CSV inspektorat',
    icon: FileCheck2,
    posClass: 'md:right-[6%] md:bottom-[6%]',
    depth: 14,
  },
  {
    id: 'clock',
    label: 'Prioritas FEFO batch',
    icon: Clock,
    posClass: 'md:left-1/2 md:-translate-x-1/2 md:bottom-[-6px]',
    depth: -12,
  },
]

/**
 * Compute deterministic metrics directly from INITIAL_SEED without fabricated figures.
 */
function buildSeedMetrics() {
  const puskesmasFacilities = INITIAL_SEED.facilities.filter((f) => f.type === 'puskesmas')
  const puskesmasCount = puskesmasFacilities.length
  const batchCount = INITIAL_SEED.medicineBatches.length
  const auditCount = INITIAL_SEED.auditLogs.length

  const statusCounts = { kritis: 0, waspada: 0, aman: 0, surplus: 0 }

  const batchDoiSeries = INITIAL_SEED.medicineBatches.map((b) => {
    const avail = Math.max(0, b.physical_qty - (b.reserved_qty || 0))
    const doi = Math.floor(avail / b.average_daily_usage)
    const daysLeft = daysToExpiry(b.expiry_date)
    const fac = INITIAL_SEED.facilities.find((f) => f.id === b.facility_id)
    const med = INITIAL_SEED.medicines.find((m) => m.id === b.medicine_id)

    let statusKey = 'surplus'
    if (doi <= 7) statusKey = 'kritis'
    else if (doi <= 14 || daysLeft <= 120) statusKey = 'waspada'
    else if (doi <= 45) statusKey = 'aman'

    statusCounts[statusKey] += 1
    return {
      id: b.id,
      batch: b.batch_number,
      medicineId: b.medicine_id,
      medicineName: med ? `${med.generic_name} ${med.strength}` : 'Obat',
      unit: med?.unit || 'unit',
      avail,
      adu: b.average_daily_usage,
      doi,
      daysLeft,
      facilityId: b.facility_id,
      facilityName: fac?.name || '-',
      statusKey,
    }
  })

  const facilityTelemetry = puskesmasFacilities.map((fac) => {
    const facBatches = batchDoiSeries.filter((b) => b.facilityId === fac.id)
    const kritisCount = facBatches.filter((b) => b.statusKey === 'kritis').length
    const lowestDoi = facBatches.length ? Math.min(...facBatches.map((b) => b.doi)) : 0
    const shortName = fac.name.replace('Puskesmas ', '').replace(' Kulon', '')
    let overallStatus = 'surplus'
    if (kritisCount > 0) overallStatus = 'kritis'
    else if (lowestDoi <= 14) overallStatus = 'waspada'

    return {
      ...fac,
      shortName,
      batchTotal: facBatches.length,
      kritisCount,
      lowestDoi,
      overallStatus,
    }
  })

  const activeFeed = INITIAL_SEED.redistributionRequests.map((req) => {
    const donor = INITIAL_SEED.facilities.find((f) => f.id === req.donor_facility_id)
    const receiver = INITIAL_SEED.facilities.find((f) => f.id === req.receiver_facility_id)
    const med = INITIAL_SEED.medicines.find((m) => m.id === req.medicine_id)
    return { ...req, donor, receiver, med }
  })

  const donorExample =
    batchDoiSeries.find((b) => b.batch === 'BYM-AMX-B204') ||
    batchDoiSeries.find((b) => b.doi > 20) ||
    batchDoiSeries[0]
  const donorBufferUnits = donorExample ? donorExample.adu * 14 : 0
  const donorSafeQuota = donorExample ? Math.max(0, donorExample.avail - donorBufferUnits) : 0

  return {
    puskesmasCount,
    batchCount,
    auditCount,
    ...statusCounts,
    batchDoiSeries,
    facilityTelemetry,
    activeFeed,
    latestAudit: INITIAL_SEED.auditLogs[0],
    donorExample,
    donorBufferUnits,
    donorSafeQuota,
  }
}

const SEED_METRICS = buildSeedMetrics()

function measureHeaderHeight() {
  if (typeof window === 'undefined') return 73
  const headerEl = document.querySelector('header')
  const measured = headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 0
  if (measured > 0) return measured
  return window.innerWidth >= 640 ? 73 : 65
}

function resolveActiveNavSection(currentScrollY) {
  if (currentScrollY < 140) return null

  const nearBottom =
    window.innerHeight + currentScrollY >= document.documentElement.scrollHeight - 40
  if (nearBottom) return NAV_ITEMS[NAV_ITEMS.length - 1].id

  const threshold = 220
  let matched = null
  for (const item of NAV_ITEMS) {
    const el = document.getElementById(item.id)
    if (el && el.getBoundingClientRect().top <= threshold) {
      matched = item.id
    }
  }
  return matched
}

function getStatusPillStyle(statusKey) {
  if (statusKey === 'kritis') {
    return {
      label: 'Kritis',
      badgeClass: 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]',
      dotClass: 'bg-[#B91C1C]',
      barClass: 'bg-[#B91C1C]',
      textClass: 'text-[#B91C1C]',
    }
  }
  if (statusKey === 'waspada') {
    return {
      label: 'Waspada',
      badgeClass: 'border-[#B45309]/30 bg-[#FFFBEB] text-[#B45309]',
      dotClass: 'bg-[#B45309]',
      barClass: 'bg-[#B45309]',
      textClass: 'text-[#B45309]',
    }
  }
  return {
    label: statusKey === 'surplus' ? 'Surplus' : 'Aman',
    badgeClass: 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]',
    dotClass: 'bg-[#0F766E]',
    barClass: 'bg-[#0F766E]',
    textClass: 'text-[#0F766E]',
  }
}

function LandingDotCursor({ enabled }) {
  const [visible, setVisible] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const rawX = useMotionValue(-100)
  const rawY = useMotionValue(-100)
  const smoothX = useSpring(rawX, { stiffness: 520, damping: 32, mass: 0.3 })
  const smoothY = useSpring(rawY, { stiffness: 520, damping: 32, mass: 0.3 })

  useEffect(() => {
    if (!enabled) return undefined

    const handleMove = (event) => {
      rawX.set(event.clientX)
      rawY.set(event.clientY)
      if (!visible) setVisible(true)
    }

    const handleOver = (event) => {
      const interactive = event.target?.closest?.(
        'a, button, [role="button"], [data-cursor="expand"]',
      )
      setExpanded(Boolean(interactive))
    }

    const handleLeave = () => {
      setVisible(false)
      setExpanded(false)
    }

    window.addEventListener('mousemove', handleMove, { passive: true })
    document.addEventListener('mouseover', handleOver, { passive: true })
    document.documentElement.addEventListener('mouseleave', handleLeave)

    return () => {
      window.removeEventListener('mousemove', handleMove)
      document.removeEventListener('mouseover', handleOver)
      document.documentElement.removeEventListener('mouseleave', handleLeave)
    }
  }, [enabled, rawX, rawY, visible])

  if (!enabled) return null

  return (
    <motion.div
      aria-hidden="true"
      style={{ x: smoothX, y: smoothY }}
      animate={{
        opacity: visible ? 1 : 0,
        scale: expanded ? 2.6 : 1,
      }}
      transition={{ duration: 0.16, ease: CALM_EASE }}
      className={cn(
        'pointer-events-none fixed left-0 top-0 z-50 -ml-[5px] -mt-[5px] size-[10px] rounded-full',
        expanded
          ? 'border border-[#002CF3] bg-[#002CF3]/15'
          : 'bg-[#002CF3]',
      )}
    />
  )
}

function ClinicalDoiRunway({ series, filterMode, onFilterChange, selectedId, onSelectId }) {
  const MAX_SCALE_DAYS = 35

  const sortedByDoi = [...series].sort((a, b) => a.doi - b.doi)
  const criticalBatches = sortedByDoi.filter((item) => item.doi <= 7)
  const bufferBatches = sortedByDoi.filter((item) => item.doi > 7 && item.doi <= 14)
  const donorBatches = [...series].filter((item) => item.doi > 14).sort((a, b) => b.doi - a.doi)

  const featuredBatches = [
    ...criticalBatches.slice(0, 2),
    ...bufferBatches.slice(0, 1),
    ...donorBatches.slice(0, 1),
  ]

  const visibleBatches =
    filterMode === 'kritis'
      ? criticalBatches
      : filterMode === 'donor'
        ? donorBatches.slice(0, 4)
        : featuredBatches

  const activeBatch =
    visibleBatches.find((item) => item.id === selectedId) || visibleBatches[0] || sortedByDoi[0]

  const filterOptions = [
    { id: 'featured', label: 'Sorotan SOP' },
    { id: 'kritis', label: `Kritis (${criticalBatches.length})` },
    { id: 'donor', label: `Siap Donor (${donorBatches.length})` },
  ]

  return (
    <div className="flex flex-col">
      <div
        role="group"
        aria-label="Saring daftar batch berdasarkan kecukupan hari"
        className="grid grid-cols-3 gap-1 rounded-xl border border-[#A6B3D5]/45 bg-[#EEF1FC]/70 p-1"
      >
        {filterOptions.map((opt) => {
          const isCurrent = filterMode === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isCurrent}
              onClick={() => onFilterChange(opt.id)}
              className={cn(
                'min-h-[44px] rounded-lg px-2 text-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3]',
                isCurrent
                  ? 'bg-[#002CF3] text-white shadow-sm'
                  : 'text-[#504B66] hover:text-[#06076A]',
              )}
            >
              {opt.label}
            </button>
          )
        })}
      </div>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-[#A6B3D5]/40 pb-2 text-[11px] font-medium text-[#504B66] sm:grid-cols-[minmax(0,1.25fr)_minmax(115px,1fr)_auto]">
        <span>Batch &amp; Puskesmas</span>
        <span className="hidden text-center sm:block">Skala 0-35+ hr (7h, 14h)</span>
        <span className="text-right">DOI</span>
      </div>

      <div className="divide-y divide-[#A6B3D5]/30 border-b border-[#A6B3D5]/40">
        {visibleBatches.map((item) => {
          const isSelected = activeBatch?.id === item.id
          const status = getStatusPillStyle(item.doi <= 7 ? 'kritis' : item.doi <= 14 ? 'waspada' : item.statusKey)
          const fillPercent = Math.max(6, Math.min(100, Math.round((item.doi / MAX_SCALE_DAYS) * 100)))

          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectId(item.id)}
              className={cn(
                'grid w-full min-h-[48px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-2.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#002CF3] sm:grid-cols-[minmax(0,1.25fr)_minmax(115px,1fr)_auto]',
                isSelected ? 'bg-[#EEF8FF]' : 'bg-white hover:bg-[#EEF1FC]/50',
              )}
            >
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-[#06076A] sm:text-sm">
                  {item.medicineName}
                </span>
                <span className="block truncate text-[11px] text-[#504B66]">
                  {item.facilityName.replace('Puskesmas ', 'Pkm. ')} &middot;{' '}
                  <span className="font-mono text-[#35449F]">{item.batch}</span>
                </span>
              </span>

              <span className="col-span-2 sm:col-span-1">
                <span className="relative block h-2 w-full overflow-hidden rounded-full bg-[#E4E9FA]">
                  <span
                    aria-hidden="true"
                    style={{ left: '20%' }}
                    className="absolute inset-y-0 w-px bg-[#A6B3D5]"
                  />
                  <span
                    aria-hidden="true"
                    style={{ left: '40%' }}
                    className="absolute inset-y-0 w-px bg-[#A6B3D5]"
                  />
                  <span
                    style={{ width: `${fillPercent}%` }}
                    className={cn('block h-full rounded-full', status.barClass)}
                  />
                </span>
              </span>

              <span className="col-start-2 row-start-1 text-right sm:col-start-3">
                <span
                  className={cn(
                    'block font-mono text-xs font-bold tabular-nums sm:text-sm',
                    status.textClass,
                  )}
                >
                  {item.doi} hr
                </span>
                <span className="block text-[11px] font-medium text-[#504B66]">
                  {status.label}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {activeBatch && (
        <div className="mt-3.5 flex flex-col gap-1.5 rounded-xl border border-[#A6B3D5]/45 bg-[#EEF1FC]/60 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="text-[#504B66]">
            <span className="font-semibold text-[#06076A]">{activeBatch.medicineName}</span>:{' '}
            <span className="font-mono tabular-nums text-[#002CF3]">
              {activeBatch.avail} {activeBatch.unit} / {activeBatch.adu} per hari = {activeBatch.doi}{' '}
              hari
            </span>
          </div>
          <div className="font-semibold text-[#06076A]">
            {activeBatch.doi <= 7
              ? 'Memicu pengajuan transfer'
              : activeBatch.doi <= 14
                ? 'Pantau stok penyangga'
                : 'Memenuhi syarat donor'}
          </div>
        </div>
      )}
    </div>
  )
}

function ThreeStagePlaceholder() {
  return (
    <div
      data-testid="three-stage-placeholder"
      aria-label="Memuat diorama jaringan 3D"
      className="relative flex h-[300px] w-full flex-col items-center justify-center overflow-hidden bg-transparent sm:h-[380px] lg:h-[430px]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[180px] w-[260px] max-w-[90%] rounded-[100%] border border-[#E4E9FA] sm:h-[220px] sm:w-[440px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[120px] w-[190px] max-w-[75%] rounded-[100%] border border-[#002CF3]/10 sm:h-[150px] sm:w-[300px]"
      />
      <div className="relative z-10 flex items-center gap-2 rounded-full border border-[#E4E9FA] bg-[#FDFEFE]/90 px-4 py-2 text-xs font-medium text-[#504B66]">
        <span className="size-2 animate-pulse rounded-full bg-[#002CF3]/70" aria-hidden="true" />
        <span className="animate-pulse">Memuat diorama 3D...</span>
      </div>
    </div>
  )
}

function StaticAerialFallback() {
  return (
    <img
      src={aerialNetworkImg}
      alt="Foto udara jaringan layanan Puskesmas Kota Semarang"
      width={896}
      height={1200}
      className="h-full w-full rounded-[28px] object-cover object-center"
    />
  )
}

class ThreeSceneBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

function OrbitalBadge({ item, orbitX, orbitY, enabled }) {
  const Icon = item.icon
  const x = useTransform(orbitX, (v) => (enabled ? v * (item.depth / 18) : 0))
  const y = useTransform(orbitY, (v) => (enabled ? v * (item.depth / 18) : 0))

  return (
    <motion.div
      style={enabled ? { x, y } : undefined}
      className={cn(
        'absolute z-10 inline-flex size-14 items-center justify-center rounded-full border border-white bg-white text-[#002CF3] shadow-[0_14px_34px_rgba(6,7,106,0.09)]',
        item.posClass,
      )}
    >
      <Icon className="size-6" aria-hidden="true" />
    </motion.div>
  )
}

function ValuePillarPreview({ pillarId, metrics, topTransfer }) {
  if (pillarId === 'buffer') {
    const ex = metrics.donorExample
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#002CF3]">Simulasi Proteksi Pengirim</span>
          <span className="font-mono font-semibold text-[#06076A]">{ex?.batch}</span>
        </div>
        <div className="rounded-xl bg-[#EEF1FC]/70 p-3 text-xs text-[#504B66]">
          <div className="font-semibold text-[#06076A]">
            {ex?.medicineName} &middot; {ex?.facilityName.replace('Puskesmas ', 'Pkm. ')}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 font-mono">
            <div>
              <div className="text-[10px] text-[#504B66]">Tersedia</div>
              <div className="font-bold text-[#06076A] tabular-nums">{ex?.avail}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#504B66]">Buffer 14h</div>
              <div className="font-bold text-[#06076A] tabular-nums">
                {metrics.donorBufferUnits}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#0F766E]">Kuota Donor</div>
              <div className="font-bold text-[#0F766E] tabular-nums">
                {metrics.donorSafeQuota}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (pillarId === 'mcds') {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#002CF3]">Peringkat Kandidat Nyata</span>
          <span className="font-mono font-bold text-[#06076A]">
            {topTransfer?.request_code} &middot; {topTransfer?.recommendation_score}/100
          </span>
        </div>
        <div className="flex flex-col gap-2 text-[11px] text-[#504B66]">
          <div className="flex items-center justify-between">
            <span>Urgency Penerima (35%)</span>
            <span className="font-mono font-semibold text-[#06076A]">
              {topTransfer?.scoreBreakdown?.urgency ?? 85}/100
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[#E4E9FA]">
            <div
              style={{ width: `${topTransfer?.scoreBreakdown?.urgency ?? 85}%` }}
              className="h-full rounded-full bg-[#002CF3]"
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            <span>Risiko Kedaluwarsa (30%)</span>
            <span className="font-mono font-semibold text-[#06076A]">
              {topTransfer?.scoreBreakdown?.expiry_risk ?? 100}/100
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[#E4E9FA]">
            <div
              style={{ width: `${topTransfer?.scoreBreakdown?.expiry_risk ?? 100}%` }}
              className="h-full rounded-full bg-[#0F766E]"
            />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[#002CF3]">Audit Mutasi Atomik</span>
        <span className="font-mono font-semibold text-[#0F766E]">
          {metrics.latestAudit?.entity_id || 'RDT-2026-0041'}
        </span>
      </div>
      <div className="rounded-xl bg-[#EEF8FF] p-3 text-xs text-[#504B66]">
        <div className="font-mono font-semibold text-[#06076A]">
          {metrics.latestAudit?.action || 'REDISTRIBUTION_REQUESTED'}
        </div>
        <div className="mt-1.5 flex items-center justify-between font-mono text-[11px]">
          <span>
            Tersedia:{' '}
            <strong className="text-[#06076A]">
              {metrics.latestAudit?.old_values?.available_qty ?? 145} &rarr;{' '}
              {metrics.latestAudit?.new_values?.available_qty ?? 125}
            </strong>
          </span>
          <span>
            Reserved:{' '}
            <strong className="text-[#002CF3]">
              {metrics.latestAudit?.old_values?.reserved_qty ?? 0} &rarr;{' '}
              {metrics.latestAudit?.new_values?.reserved_qty ?? 20}
            </strong>
          </span>
        </div>
      </div>
    </div>
  )
}

function LandingNavbar() {
  const shouldReduceMotion = useReducedMotion()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [activeNav, setActiveNav] = useState(null)
  const [hoveredNav, setHoveredNav] = useState(null)
  const [mobileOpen, setMobileOpen] = useState(false)

  const headerRef = useRef(null)
  const menuBtnRef = useRef(null)
  const scrollAnimRef = useRef(null)
  const isProgrammaticScrollRef = useRef(false)

  useEffect(() => {
    const syncNavbarFromViewport = () => {
      const y = window.scrollY
      setScrolled(y > 24)
      if (!isProgrammaticScrollRef.current) {
        setActiveNav(resolveActiveNavSection(y))
      }
    }

    syncNavbarFromViewport()
    const rafId = window.requestAnimationFrame(syncNavbarFromViewport)
    return () => {
      window.cancelAnimationFrame(rafId)
      scrollAnimRef.current?.stop()
    }
  }, [])

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const nextScrolled = latest > 24
    if (nextScrolled !== scrolled) setScrolled(nextScrolled)

    if (!isProgrammaticScrollRef.current) {
      const nextSection = resolveActiveNavSection(latest)
      if (nextSection !== activeNav) setActiveNav(nextSection)
    }
  })

  useEffect(() => {
    if (!mobileOpen) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMobileOpen(false)
        menuBtnRef.current?.focus()
      }
    }

    function handlePointerDown(event) {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setMobileOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [mobileOpen])

  const highlightedNav = hoveredNav ?? activeNav
  const indicatorTransition = shouldReduceMotion ? { duration: 0 } : { duration: 0.24, ease: CALM_EASE }
  const mobileMenuTransition = shouldReduceMotion ? { duration: 0 } : { duration: 0.24, ease: CALM_EASE }

  function handleSectionScroll(event, targetId, navId = null) {
    event.preventDefault()
    setActiveNav(navId)
    setHoveredNav(null)
    setMobileOpen(false)

    const isTopTarget = targetId === 'main-content'
    const targetEl = isTopTarget ? null : document.getElementById(targetId)
    if (!isTopTarget && !targetEl) return

    window.history.replaceState(null, '', `#${targetId}`)

    const headerClearance = measureHeaderHeight()
    const targetY = isTopTarget
      ? 0
      : Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - headerClearance)

    scrollAnimRef.current?.stop()

    if (shouldReduceMotion) {
      isProgrammaticScrollRef.current = false
      window.scrollTo({ top: targetY, behavior: 'instant' })
      return
    }

    isProgrammaticScrollRef.current = true

    const cancelOnUserInput = () => {
      isProgrammaticScrollRef.current = false
      scrollAnimRef.current?.stop()
    }

    window.addEventListener('wheel', cancelOnUserInput, { passive: true, once: true })
    window.addEventListener('touchstart', cancelOnUserInput, { passive: true, once: true })

    scrollAnimRef.current = animate(window.scrollY, targetY, {
      duration: 0.45,
      ease: CALM_EASE,
      onUpdate: (latest) => {
        window.scrollTo({ top: latest, behavior: 'instant' })
      },
      onComplete: () => {
        window.scrollTo({ top: targetY, behavior: 'instant' })
        isProgrammaticScrollRef.current = false
        window.removeEventListener('wheel', cancelOnUserInput)
        window.removeEventListener('touchstart', cancelOnUserInput)
      },
      onStop: () => {
        isProgrammaticScrollRef.current = false
        window.removeEventListener('wheel', cancelOnUserInput)
        window.removeEventListener('touchstart', cancelOnUserInput)
      },
    })
  }

  return (
    <>
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="landing-mobile-backdrop"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.22, ease: 'easeOut' }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-30 bg-[#06076A]/20 lg:hidden"
          />
        )}
      </AnimatePresence>

      <header
        ref={headerRef}
        className={cn(
          'fixed inset-x-0 top-0 z-40 transition-colors duration-200',
          scrolled || mobileOpen
            ? 'border-b border-[#A6B3D5]/40 bg-[#FDFEFE]/95 text-[#06076A] backdrop-blur-md'
            : 'border-b border-transparent bg-[#FDFEFE]/80 text-[#06076A]',
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-8">
          <a
            href="#main-content"
            aria-label="PALUNG-OS Beranda"
            onClick={(event) => handleSectionScroll(event, 'main-content', null)}
            className="inline-flex min-h-[44px] min-w-0 shrink-0 items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3]"
          >
            <PalungLogoMark className="size-7" />
            <span className="font-display text-lg font-extrabold tracking-[-0.03em] text-[#002CF3] sm:text-xl">
              PALUNG-OS
            </span>
          </a>

          <div className="flex items-center gap-2 lg:gap-8">
            <nav
              aria-label="Navigasi halaman utama"
              onMouseLeave={() => setHoveredNav(null)}
              className="hidden items-center gap-7 lg:flex"
            >
              {NAV_ITEMS.map((item) => {
                const isHighlighted = highlightedNav === item.id
                const isActive = activeNav === item.id
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    aria-current={isActive ? 'location' : undefined}
                    onMouseEnter={() => setHoveredNav(item.id)}
                    onFocus={() => setHoveredNav(item.id)}
                    onBlur={() => setHoveredNav(null)}
                    onClick={(event) => handleSectionScroll(event, item.id, item.id)}
                    className={cn(
                      'relative inline-flex min-h-[44px] items-center px-1 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3]',
                      isHighlighted || isActive
                        ? 'text-[#002CF3]'
                        : 'text-[#504B66] hover:text-[#06076A]',
                    )}
                  >
                    <span>{item.label}</span>
                    {isHighlighted && (
                      <motion.span
                        layoutId="landing-navbar-indicator"
                        aria-hidden="true"
                        transition={indicatorTransition}
                        className="absolute inset-x-0 bottom-2 h-[2px] rounded-full bg-[#002CF3]"
                      />
                    )}
                  </a>
                )
              })}
            </nav>

            <Link
              to="/login"
              aria-label="Masuk"
              className={cn(
                'group inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#D4E0FA] bg-[#EFF4FF] px-5 text-sm font-semibold text-[#002CF3] transition-all duration-150 hover:border-[#002CF3] hover:bg-[#002CF3] hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3] focus-visible:ring-offset-2',
                mobileOpen && 'hidden lg:inline-flex',
              )}
            >
              <span>Masuk</span>
              <ArrowRight
                className="size-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            <button
              ref={menuBtnRef}
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="landing-mobile-menu"
              aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex size-11 items-center justify-center rounded-full text-[#06076A] transition-colors hover:bg-[#E4E9FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3] lg:hidden"
            >
              {mobileOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {mobileOpen && (
            <motion.div
              id="landing-mobile-menu"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={mobileMenuTransition}
              className="overflow-hidden border-t border-[#A6B3D5]/40 bg-[#FDFEFE] text-[#06076A] lg:hidden"
            >
              <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 pb-5 pt-3 sm:px-8">
                <nav
                  aria-label="Navigasi seluler"
                  className="grid grid-cols-3 gap-1 border-b border-[#A6B3D5]/40 pb-3"
                >
                  {NAV_ITEMS.map((item) => {
                    const isActive = activeNav === item.id
                    return (
                      <a
                        key={item.id}
                        href={item.href}
                        aria-current={isActive ? 'location' : undefined}
                        onClick={(event) => handleSectionScroll(event, item.id, item.id)}
                        className={cn(
                          'relative inline-flex min-h-[44px] items-center justify-center px-1 text-center text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3]',
                          isActive
                            ? 'border-b-2 border-[#002CF3] text-[#002CF3]'
                            : 'text-[#504B66] hover:text-[#06076A]',
                        )}
                      >
                        {item.label}
                      </a>
                    )
                  })}
                </nav>

                <Button
                  asChild
                  className="min-h-[44px] w-full rounded-full bg-[#002CF3] px-5 text-sm font-semibold text-white hover:bg-[#06076A] focus-visible:ring-[#002CF3]"
                >
                  <Link to="/login" onClick={() => setMobileOpen(false)}>
                    Masuk ke Sistem
                  </Link>
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  )
}

export function LandingPage() {
  const shouldReduceMotion = useReducedMotion()
  const [isPointerFine, setIsPointerFine] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)

  useEffect(() => {
    const pointerQuery = window.matchMedia('(pointer: fine)')
    const desktopQuery = window.matchMedia('(min-width: 1024px)')
    const sync = () => {
      setIsPointerFine(pointerQuery.matches)
      setIsDesktop(desktopQuery.matches)
    }
    sync()
    pointerQuery.addEventListener('change', sync)
    desktopQuery.addEventListener('change', sync)
    return () => {
      pointerQuery.removeEventListener('change', sync)
      desktopQuery.removeEventListener('change', sync)
    }
  }, [])

  const enableRichDesktopMotion = Boolean(!shouldReduceMotion && isPointerFine && isDesktop)

  // Global scroll progress (right-edge indicator) + elastic velocity skewY
  const { scrollY, scrollYProgress } = useScroll()
  const scrollVelocity = useVelocity(scrollY)
  const skewTarget = useMotionValue(0)
  const smoothSkew = useSpring(skewTarget, { stiffness: 240, damping: 28, mass: 0.35 })
  const suppressSkewUntilRef = useRef(0)

  useMotionValueEvent(scrollVelocity, 'change', (latestVel) => {
    if (!enableRichDesktopMotion || performance.now() < suppressSkewUntilRef.current) {
      if (skewTarget.get() !== 0) skewTarget.set(0)
      return
    }
    const clamped = Math.max(-2.2, Math.min(2.2, (latestVel / 2400) * 2.2))
    skewTarget.set(clamped)
  })

  // Hero 2.5D fan-out card transforms
  const heroStageRef = useRef(null)
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroStageRef,
    offset: ['start end', 'end start'],
  })
  const leftCardY = useTransform(heroProgress, [0, 1], [16, -24])
  const leftCardRotate = useTransform(heroProgress, [0, 1], [-1.5, -5.5])
  const rightCardY = useTransform(heroProgress, [0, 1], [24, -18])
  const rightCardRotate = useTransform(heroProgress, [0, 1], [1.5, 5.5])

  // Statement orbital parallax springs (Chapter 3)
  const orbitRawX = useMotionValue(0)
  const orbitRawY = useMotionValue(0)
  const orbitX = useSpring(orbitRawX, { stiffness: 120, damping: 20 })
  const orbitY = useSpring(orbitRawY, { stiffness: 120, damping: 20 })

  // Chapter 4 horizontal value strip cursor preview
  const [activePillarId, setActivePillarId] = useState(null)
  const previewX = useMotionValue(-300)
  const previewY = useMotionValue(-300)
  const smoothPreviewX = useSpring(previewX, { stiffness: 280, damping: 26 })
  const smoothPreviewY = useSpring(previewY, { stiffness: 280, damping: 26 })

  // Chapter 2 & 5 interactive states
  const [selectedNodeId, setSelectedNodeId] = useState(2)
  const [activeSopStep, setActiveSopStep] = useState(0)
  const [doiFilterMode, setDoiFilterMode] = useState('featured')
  const [selectedBatchId, setSelectedBatchId] = useState(SEED_METRICS.batchDoiSeries[0]?.id ?? 101)

  const metrics = SEED_METRICS
  const topTransfer = metrics.activeFeed[0]
  const topDonorBatch =
    metrics.batchDoiSeries.find(
      (b) => b.facilityId === topTransfer?.donor_facility_id && b.medicineId === topTransfer?.medicine_id,
    ) || metrics.batchDoiSeries.find((b) => b.doi > 14)

  const selectedNode =
    metrics.facilityTelemetry.find((f) => f.id === selectedNodeId) ||
    metrics.facilityTelemetry[0]
  const selectedNodeTransfer =
    metrics.activeFeed.find(
      (req) =>
        req.donor_facility_id === selectedNode?.id ||
        req.receiver_facility_id === selectedNode?.id,
    ) || topTransfer

  const selectedNodeStatus = getStatusPillStyle(selectedNode?.overallStatus || 'aman')

  useLayoutEffect(() => {
    let cancelled = false
    let userScrolledManually = false

    const markManualScroll = () => {
      userScrolledManually = true
    }

    const alignToCurrentHash = () => {
      if (cancelled || userScrolledManually) return
      const rawHash = window.location.hash.replace(/^#/, '')
      if (!rawHash) return
      suppressSkewUntilRef.current = performance.now() + 280
      skewTarget.set(0)
      smoothSkew.jump(0)
      if (rawHash === 'main-content') {
        window.scrollTo({ top: 0, behavior: 'instant' })
      } else {
        const targetEl = document.getElementById(rawHash)
        if (targetEl) {
          const targetY = Math.max(
            0,
            Math.round(targetEl.getBoundingClientRect().top + window.scrollY - measureHeaderHeight()),
          )
          window.scrollTo({ top: targetY, behavior: 'instant' })
        }
      }
      window.requestAnimationFrame(() => {
        skewTarget.set(0)
        smoothSkew.jump(0)
      })
    }

    let hashRafId = null
    const handleHashChange = () => {
      alignToCurrentHash()
      if (hashRafId !== null) window.cancelAnimationFrame(hashRafId)
      hashRafId = window.requestAnimationFrame(alignToCurrentHash)
    }

    alignToCurrentHash()
    const rafId = window.requestAnimationFrame(alignToCurrentHash)
    document.fonts?.ready?.then(() => {
      if (!cancelled && !userScrolledManually) {
        window.requestAnimationFrame(alignToCurrentHash)
      }
    })
    window.addEventListener('load', alignToCurrentHash, { once: true })
    window.addEventListener('wheel', markManualScroll, { passive: true, once: true })
    window.addEventListener('touchstart', markManualScroll, { passive: true, once: true })
    window.addEventListener('hashchange', handleHashChange)
    return () => {
      cancelled = true
      window.cancelAnimationFrame(rafId)
      if (hashRafId !== null) window.cancelAnimationFrame(hashRafId)
      window.removeEventListener('load', alignToCurrentHash)
      window.removeEventListener('wheel', markManualScroll)
      window.removeEventListener('touchstart', markManualScroll)
      window.removeEventListener('hashchange', handleHashChange)
    }
  }, [skewTarget, smoothSkew])

  function scrollToSection(event, targetId) {
    event?.preventDefault()
    const targetEl = document.getElementById(targetId)
    if (!targetEl) return
    window.history.replaceState(null, '', `#${targetId}`)
    const targetY = Math.max(
      0,
      Math.round(targetEl.getBoundingClientRect().top + window.scrollY - measureHeaderHeight()),
    )
    if (shouldReduceMotion) {
      window.scrollTo({ top: targetY, behavior: 'instant' })
      return
    }
    animate(window.scrollY, targetY, {
      duration: 0.45,
      ease: CALM_EASE,
      onUpdate: (latest) => window.scrollTo({ top: latest, behavior: 'instant' }),
      onComplete: () => {
        suppressSkewUntilRef.current = performance.now() + 220
        skewTarget.set(0)
        smoothSkew.jump(0)
        window.scrollTo({ top: targetY, behavior: 'instant' })
      },
    })
  }

  function handleOrbitPointerMove(event) {
    if (!enableRichDesktopMotion) return
    const rect = event.currentTarget.getBoundingClientRect()
    const nx = (event.clientX - rect.left) / rect.width - 0.5
    const ny = (event.clientY - rect.top) / rect.height - 0.5
    orbitRawX.set(nx * 24)
    orbitRawY.set(ny * 18)
  }

  function handleOrbitPointerLeave() {
    orbitRawX.set(0)
    orbitRawY.set(0)
  }

  function handleValueStripMove(event) {
    if (!enableRichDesktopMotion) return
    const cardW = 320
    const cardH = 152
    const nextX = Math.min(window.innerWidth - cardW - 24, event.clientX + 22)
    const nextY = Math.min(window.innerHeight - cardH - 24, Math.max(88, event.clientY - 72))
    previewX.set(nextX)
    previewY.set(nextY)
  }

  const activePillar = VALUE_PILLARS.find((p) => p.id === activePillarId) || null

  return (
    <div className="min-h-screen bg-[#FDFEFE] text-[#06076A]">
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <LandingDotCursor enabled={enableRichDesktopMotion} />

      {/* Thin Right-Edge Vertical Scroll Progress Track (Desktop md+) */}
      {!shouldReduceMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-24 right-2 top-24 z-30 hidden w-[3px] overflow-hidden rounded-full bg-[#E4E9FA] md:block"
        >
          <motion.div
            style={{ scaleY: scrollYProgress, transformOrigin: 'top' }}
            className="h-full w-full bg-[#002CF3]"
          />
        </div>
      )}

      <LandingNavbar />

      <div className="overflow-x-clip">
        <motion.main
          id="main-content"
          tabIndex={-1}
          style={enableRichDesktopMotion ? { skewY: smoothSkew } : undefined}
          className="origin-center will-change-transform"
        >
          {/* ====================================================================
           * BAB 1 & 2: HERO #FDFEFE + SEAMLESS 3D STUDIO (#jaringan-3d)
           * ================================================================== */}
          <section
            ref={heroStageRef}
            className="bg-[#FDFEFE] pb-14 pt-24 sm:pb-20 sm:pt-28 lg:pb-24 lg:pt-28"
          >
            <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
              <div className="mx-auto max-w-3xl text-center">
                <h1 className="font-display text-[clamp(2.4rem,6.4vw,4.85rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-[#002CF3]">
                  Distribusi Obat
                  <br />
                  Tanpa Krisis
                </h1>
                <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#504B66] sm:text-lg">
                  Orkestrasi realokasi obat antar-Puskesmas Kota Semarang sebelum stok menipis
                  atau melewati batas kedaluwarsa.
                </p>

                <div className="mt-6 flex justify-center">
                  <Button
                    asChild
                    className="min-h-[48px] gap-2.5 rounded-full bg-[#002CF3] px-8 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(0,44,243,0.22)] hover:bg-[#06076A] focus-visible:ring-[#002CF3]"
                  >
                    <Link to="/login">
                      <span>Masuk ke Sistem</span>
                      <ArrowRight data-icon="inline-end" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Seamless 3D Light Architectural Studio Stage + 2.5D Parallax Cards */}
              <div id="jaringan-3d" className="relative mt-8 scroll-mt-[84px] lg:mt-10">
                {selectedNodeTransfer && (
                  <motion.div
                    style={
                      enableRichDesktopMotion
                        ? { y: leftCardY, rotate: leftCardRotate }
                        : undefined
                    }
                    className="pointer-events-auto relative z-20 hidden w-72 rounded-2xl border border-[#A6B3D5]/45 bg-white/95 p-4 shadow-[0_20px_50px_rgba(6,7,106,0.08)] lg:absolute lg:left-2 lg:top-8 lg:block"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="text-[#002CF3]">Rute Aktif</span>
                      <span className="font-mono text-[#0F766E] tabular-nums">
                        {selectedNodeTransfer.request_code}
                      </span>
                    </div>
                    <div className="mt-2 font-display text-sm font-bold text-[#06076A]">
                      {selectedNodeTransfer.med?.generic_name}{' '}
                      {selectedNodeTransfer.med?.strength}
                    </div>
                    <div className="mt-1 text-xs text-[#504B66]">
                      {selectedNodeTransfer.donor?.name?.replace('Puskesmas ', 'Pkm. ')} &rarr;{' '}
                      {selectedNodeTransfer.receiver?.name?.replace('Puskesmas ', 'Pkm. ')}
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-[#A6B3D5]/30 pt-2.5 text-[11px] font-medium">
                      <span className="text-[#504B66]">Skor MCDS</span>
                      <span className="font-mono font-bold text-[#002CF3] tabular-nums">
                        {selectedNodeTransfer.recommendation_score}/100
                      </span>
                    </div>
                  </motion.div>
                )}

                {selectedNode && (
                  <motion.div
                    style={
                      enableRichDesktopMotion
                        ? { y: rightCardY, rotate: rightCardRotate }
                        : undefined
                    }
                    className="pointer-events-auto relative z-20 hidden w-72 rounded-2xl border border-[#A6B3D5]/45 bg-white/95 p-4 shadow-[0_20px_50px_rgba(6,7,106,0.08)] lg:absolute lg:bottom-8 lg:right-2 lg:block"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-medium text-[#504B66]">
                        {selectedNode.code}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                          selectedNodeStatus.badgeClass,
                        )}
                      >
                        {STATUS_META[selectedNode.overallStatus]?.label ||
                          selectedNodeStatus.label}
                      </span>
                    </div>
                    <div className="mt-2 font-display text-base font-bold text-[#06076A]">
                      {selectedNode.name}
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 border-t border-[#A6B3D5]/30 pt-2.5 text-xs">
                      <div>
                        <div className="text-[10px] text-[#504B66]">Batch</div>
                        <div className="font-display font-bold text-[#06076A] tabular-nums">
                          {selectedNode.batchTotal}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#504B66]">Kritis</div>
                        <div className="font-display font-bold text-[#B91C1C] tabular-nums">
                          {selectedNode.kritisCount}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#504B66]">DOI Min</div>
                        <div className="font-display font-bold text-[#002CF3] tabular-nums">
                          {selectedNode.lowestDoi} hr
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                <div
                  data-testid="semarang-network-3d-stage"
                  className="relative mx-auto h-[300px] w-full max-w-4xl overflow-hidden bg-transparent sm:h-[380px] lg:h-[430px]"
                >
                  {shouldReduceMotion ? (
                    <StaticAerialFallback />
                  ) : (
                    <ThreeSceneBoundary fallback={<StaticAerialFallback />}>
                      <Suspense fallback={<ThreeStagePlaceholder />}>
                        <SemarangNetwork3D
                          facilities={metrics.facilityTelemetry}
                          selectedNodeId={selectedNodeId}
                          onSelectNode={setSelectedNodeId}
                          fallback={<StaticAerialFallback />}
                        />
                      </Suspense>
                    </ThreeSceneBoundary>
                  )}
                </div>

                {/* Mobile & Tablet Live Telemetry Pair (< lg) */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:hidden">
                  {selectedNode && (
                    <div className="rounded-2xl border border-[#A6B3D5]/45 bg-white p-4 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#504B66]">
                          {selectedNode.code}
                        </span>
                        <span
                          className={cn(
                            'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                            selectedNodeStatus.badgeClass,
                          )}
                        >
                          {STATUS_META[selectedNode.overallStatus]?.label ||
                            selectedNodeStatus.label}
                        </span>
                      </div>
                      <div className="mt-1.5 font-display text-base font-bold text-[#06076A]">
                        {selectedNode.name}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs text-[#504B66]">
                        <span>Batch: {selectedNode.batchTotal}</span>
                        <span>Kritis: {selectedNode.kritisCount}</span>
                        <span className="font-semibold text-[#002CF3] tabular-nums">
                          DOI {selectedNode.lowestDoi} hr
                        </span>
                      </div>
                    </div>
                  )}

                  {selectedNodeTransfer && (
                    <div className="rounded-2xl border border-[#A6B3D5]/45 bg-white p-4 shadow-sm">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#002CF3]">Rute Aktif</span>
                        <span className="font-mono font-semibold text-[#0F766E] tabular-nums">
                          {selectedNodeTransfer.request_code} &middot; MCDS{' '}
                          {selectedNodeTransfer.recommendation_score}
                        </span>
                      </div>
                      <div className="mt-1.5 font-display text-sm font-bold text-[#06076A]">
                        {selectedNodeTransfer.med?.generic_name}{' '}
                        {selectedNodeTransfer.med?.strength}
                      </div>
                      <div className="mt-1 text-xs text-[#504B66]">
                        {selectedNodeTransfer.donor?.name?.replace('Puskesmas ', 'Pkm. ')} &rarr;{' '}
                        {selectedNodeTransfer.receiver?.name?.replace('Puskesmas ', 'Pkm. ')}
                      </div>
                    </div>
                  )}
                </div>

                {/* Synchronized 4-Puskesmas Interactive Selector Bar */}
                <div className="mt-6 flex flex-col items-center gap-3">
                  <div
                    role="group"
                    aria-label="Pilih unit Puskesmas Semarang"
                    className="grid w-full max-w-2xl grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:justify-center"
                  >
                    {metrics.facilityTelemetry.map((fac) => {
                      const isSelected = selectedNode?.id === fac.id
                      const st = getStatusPillStyle(fac.overallStatus)
                      return (
                        <button
                          key={fac.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedNodeId(fac.id)}
                          className={cn(
                            'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3] sm:text-sm',
                            isSelected
                              ? 'border-[#002CF3] bg-[#002CF3] text-white shadow-[0_10px_24px_rgba(0,44,243,0.2)]'
                              : 'border-[#A6B3D5]/60 bg-white text-[#06076A] hover:border-[#002CF3]',
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              'size-2 shrink-0 rounded-full',
                              isSelected ? 'bg-white' : st.dotClass,
                            )}
                          />
                          <span className="truncate">{fac.shortName}</span>
                          <span
                            className={cn(
                              'font-mono text-[11px] tabular-nums',
                              isSelected ? 'text-[#E4E9FA]' : 'text-[#504B66]',
                            )}
                          >
                            {fac.lowestDoi} hr
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ====================================================================
           * BAB 3: STATEMENT WARM CREAM #FDF2E9 + ORBITAL ICON RING
           * ================================================================== */}
          <section
            onMouseMove={handleOrbitPointerMove}
            onMouseLeave={handleOrbitPointerLeave}
            className="relative overflow-hidden bg-[#FDF2E9] py-20 sm:py-28 lg:py-36"
          >
            <div className="relative mx-auto max-w-5xl px-4 sm:px-8">
              {/* Mobile & Tablet Safe Top Icons */}
              <div className="mb-8 flex flex-wrap justify-center gap-3 md:hidden">
                {ORBITAL_ITEMS.slice(0, 4).map((item) => {
                  const Icon = item.icon
                  return (
                    <div
                      key={item.id}
                      title={item.label}
                      className="inline-flex size-12 items-center justify-center rounded-full border border-white bg-white text-[#002CF3] shadow-[0_10px_24px_rgba(6,7,106,0.08)]"
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                  )
                })}
              </div>

              {/* Desktop Orbital Icon Ring */}
              <div
                aria-hidden="true"
                className="pointer-events-none hidden md:block"
              >
                {ORBITAL_ITEMS.map((item) => (
                  <OrbitalBadge
                    key={item.id}
                    item={item}
                    orbitX={orbitX}
                    orbitY={orbitY}
                    enabled={enableRichDesktopMotion}
                  />
                ))}
              </div>

              <div className="relative z-20 mx-auto max-w-2xl py-6 text-center md:py-24">
                <h2 className="font-display text-[clamp(2.15rem,5.5vw,4.5rem)] font-extrabold leading-[1.02] tracking-[-0.04em] text-[#002CF3]">
                  Stok Aman 14 Hari
                  <br />
                  Tanpa Kekosongan
                </h2>
                <p className="mt-5 text-base font-medium text-[#504B66] sm:text-lg">
                  Redistribusi horizontal otomatis antar-Puskesmas
                </p>
              </div>

              {/* Mobile & Tablet Safe Bottom Icons */}
              <div className="mt-8 flex flex-wrap justify-center gap-3 md:hidden">
                {ORBITAL_ITEMS.slice(4).map((item) => {
                  const Icon = item.icon
                  return (
                    <div
                      key={item.id}
                      title={item.label}
                      className="inline-flex size-12 items-center justify-center rounded-full border border-white bg-white text-[#002CF3] shadow-[0_10px_24px_rgba(6,7,106,0.08)]"
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                  )
                })}
              </div>
            </div>
          </section>

          {/* ====================================================================
           * BAB 4: HORIZONTAL VALUE STRIP #FDFEFE + FLOATING CURSOR PREVIEW
           * ================================================================== */}
          <section
            onMouseMove={handleValueStripMove}
            onMouseLeave={() => {
              if (enableRichDesktopMotion) setActivePillarId(null)
            }}
            className="relative bg-[#FDFEFE] py-20 sm:py-28"
          >
            <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
              <div className="text-sm font-semibold text-[#002CF3]">Tiga Mekanisme Kendali</div>

              <div className="mt-6 divide-y divide-[#A6B3D5]/45 border-y border-[#A6B3D5]/45">
                {VALUE_PILLARS.map((pillar) => {
                  const isActive = activePillarId === pillar.id
                  return (
                    <div key={pillar.id}>
                      <button
                        type="button"
                        data-cursor="expand"
                        aria-expanded={isActive}
                        onMouseEnter={() => {
                          if (enableRichDesktopMotion) setActivePillarId(pillar.id)
                        }}
                        onClick={() =>
                          setActivePillarId((prev) => (prev === pillar.id ? null : pillar.id))
                        }
                        className="group flex min-h-[76px] w-full flex-col justify-between gap-2 py-6 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3] md:flex-row md:items-center md:gap-8 md:py-8"
                      >
                        <div className="flex items-baseline gap-4">
                          <span className="font-mono text-xs font-bold text-[#002CF3] tabular-nums">
                            {pillar.num}
                          </span>
                          <span
                            className={cn(
                              'font-display text-2xl font-bold tracking-[-0.03em] transition-colors sm:text-3xl lg:text-[38px]',
                              isActive
                                ? 'text-[#002CF3]'
                                : 'text-[#06076A] group-hover:text-[#002CF3]',
                            )}
                          >
                            {pillar.title}
                          </span>
                        </div>
                        <span className="max-w-md text-sm leading-relaxed text-[#504B66]">
                          {pillar.subtitle}
                        </span>
                      </button>

                      {/* Mobile & Keyboard Inline Preview (< lg) */}
                      <AnimatePresence initial={false}>
                        {isActive && (
                          <motion.div
                            initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                            transition={
                              shouldReduceMotion
                                ? { duration: 0 }
                                : { duration: 0.22, ease: CALM_EASE }
                            }
                            className="overflow-hidden lg:hidden"
                          >
                            <div className="mb-5 rounded-2xl border border-[#A6B3D5]/45 bg-white p-4 shadow-sm">
                              <ValuePillarPreview
                                pillarId={pillar.id}
                                metrics={metrics}
                                topTransfer={topTransfer}
                              />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Desktop Floating Spring Preview Card */}
            <AnimatePresence>
              {enableRichDesktopMotion && activePillar && (
                <motion.div
                  key={activePillar.id}
                  data-testid="floating-pillar-preview"
                  aria-hidden="true"
                  style={{ x: smoothPreviewX, y: smoothPreviewY }}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.16, ease: CALM_EASE }}
                  className="pointer-events-none fixed left-0 top-0 z-30 hidden w-80 rounded-2xl border border-[#A6B3D5]/45 bg-white p-5 shadow-[0_24px_60px_rgba(6,7,106,0.12)] lg:block"
                >
                  <ValuePillarPreview
                    pillarId={activePillar.id}
                    metrics={metrics}
                    topTransfer={topTransfer}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* ====================================================================
           * BAB 5: SOFT ICE BLUE #EEF8FF SPLIT SQUIRCLE + GHOST-TO-SOLID SWITCHER
           * ================================================================== */}
          <section
            id="core-tech"
            className="scroll-mt-[65px] bg-[#EEF8FF] py-20 sm:scroll-mt-[73px] sm:py-28"
          >
            <div className="mx-auto grid max-w-[1280px] gap-10 px-4 sm:px-8 lg:grid-cols-12 lg:items-center lg:gap-14">
              {/* Left Column: Cobalt Squircle #35449F + Live Floating White Screen */}
              <div className="lg:col-span-6">
                <div className="rounded-[36px] bg-[#35449F] p-4 shadow-[0_28px_70px_rgba(6,7,106,0.16)] sm:p-7">
                  <div className="mb-4 flex items-center justify-between px-1 text-xs font-semibold text-[#E4E9FA]">
                    <span>Pratinjau Alur PALUNG-OS</span>
                    <span className="font-mono">
                      Gerbang 0{activeSopStep + 1} / 03
                    </span>
                  </div>

                  <div className="rounded-[24px] bg-white p-5 shadow-[0_18px_40px_rgba(6,7,106,0.18)] sm:p-6">
                    <AnimatePresence mode="wait">
                      {activeSopStep === 0 && (
                        <motion.div
                          key="squircle-doi"
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { duration: 0.2, ease: CALM_EASE }
                          }
                        >
                          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                              <div className="text-xs font-semibold text-[#002CF3]">
                                Kecukupan Harian Gudang
                              </div>
                              <h3 className="mt-0.5 font-display text-lg font-bold text-[#06076A]">
                                Prioritas DOI {metrics.batchCount} batch aktif
                              </h3>
                            </div>
                            <span className="font-mono text-xs font-semibold text-[#B91C1C]">
                              {metrics.kritis} batch kritis
                            </span>
                          </div>

                          <ClinicalDoiRunway
                            series={metrics.batchDoiSeries}
                            filterMode={doiFilterMode}
                            onFilterChange={setDoiFilterMode}
                            selectedId={selectedBatchId}
                            onSelectId={setSelectedBatchId}
                          />
                        </motion.div>
                      )}

                      {activeSopStep === 1 && (
                        <motion.div
                          key="squircle-mcds"
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { duration: 0.2, ease: CALM_EASE }
                          }
                          className="flex flex-col gap-4"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                              <div className="text-xs font-semibold text-[#002CF3]">
                                Multi-Criteria Decision Scoring
                              </div>
                              <h3 className="mt-0.5 font-display text-lg font-bold text-[#06076A]">
                                Empat bobot penilaian kandidat donor
                              </h3>
                            </div>
                            {topTransfer && (
                              <span className="font-mono text-xs font-bold text-[#0F766E] tabular-nums">
                                {topTransfer.request_code} &middot;{' '}
                                {topTransfer.recommendation_score}/100
                              </span>
                            )}
                          </div>

                          {topTransfer && (
                            <div className="text-xs text-[#504B66]">
                              Rute tertinggi:{' '}
                              <span className="font-semibold text-[#06076A]">
                                {topTransfer.donor?.name?.replace('Puskesmas ', 'Pkm. ')} &rarr;{' '}
                                {topTransfer.receiver?.name?.replace('Puskesmas ', 'Pkm. ')}
                              </span>
                            </div>
                          )}

                          <div className="divide-y divide-[#A6B3D5]/30 border-y border-[#A6B3D5]/40">
                            {[
                              {
                                label: 'Urgency Penerima (35%)',
                                score: topTransfer?.scoreBreakdown?.urgency ?? 85,
                              },
                              {
                                label: 'Risiko Kedaluwarsa (30%)',
                                score: topTransfer?.scoreBreakdown?.expiry_risk ?? 100,
                              },
                              {
                                label: 'Kapasitas Surplus (20%)',
                                score: topTransfer?.scoreBreakdown?.surplus_capacity ?? 100,
                              },
                              {
                                label: 'Efisiensi Jarak (15%)',
                                score: topTransfer?.scoreBreakdown?.distance_efficiency ?? 100,
                              },
                            ].map((item, barIdx) => (
                              <div key={item.label} className="py-3">
                                <div className="flex items-center justify-between text-xs font-semibold text-[#06076A] sm:text-sm">
                                  <span>{item.label}</span>
                                  <span className="font-mono text-[#002CF3] tabular-nums">
                                    {item.score}/100
                                  </span>
                                </div>
                                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E4E9FA]">
                                  <motion.div
                                    initial={shouldReduceMotion ? false : { scaleX: 0 }}
                                    animate={{ scaleX: 1 }}
                                    transition={
                                      shouldReduceMotion
                                        ? { duration: 0 }
                                        : {
                                          duration: 0.34,
                                          delay: barIdx * 0.04,
                                          ease: ARCHITECTURAL_EASE,
                                        }
                                    }
                                    style={{ width: `${item.score}%`, transformOrigin: 'left' }}
                                    className="h-full rounded-full bg-[#002CF3]"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-col gap-1 rounded-xl bg-[#EEF1FC]/70 px-3.5 py-2.5 text-xs text-[#504B66] sm:flex-row sm:items-center sm:justify-between">
                            <span>Proteksi buffer donor min. 14 hari</span>
                            {topDonorBatch && (
                              <span className="font-mono font-semibold text-[#06076A] tabular-nums">
                                {topDonorBatch.batch}: DOI {topDonorBatch.doi} hari
                              </span>
                            )}
                          </div>
                        </motion.div>
                      )}

                      {activeSopStep === 2 && (
                        <motion.div
                          key="squircle-token"
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { duration: 0.2, ease: CALM_EASE }
                          }
                          className="flex flex-col gap-4"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                              <div className="text-xs font-semibold text-[#002CF3]">
                                Penguncian Stok &amp; Verifikasi Kurir
                              </div>
                              <h3 className="mt-0.5 font-display text-lg font-bold text-[#06076A]">
                                Kunci stok &amp; token 6-digit
                              </h3>
                            </div>
                            <span className="font-mono text-xs font-semibold text-[#504B66]">
                              {metrics.auditCount} entri audit awal
                            </span>
                          </div>

                          <ol className="divide-y divide-[#A6B3D5]/30 border-y border-[#A6B3D5]/40">
                            <li className="grid gap-1 py-3 sm:grid-cols-[135px_1fr] sm:items-baseline sm:gap-3">
                              <div className="font-display text-sm font-bold text-[#06076A]">
                                <span className="mr-2 font-mono text-xs text-[#002CF3]">01</span>
                                Kunci stok
                              </div>
                              <p className="text-xs leading-relaxed text-[#504B66]">
                                Unit tersedia langsung dipindah ke cadangan terkunci saat pengajuan
                                dikirim.
                              </p>
                            </li>
                            <li className="grid gap-1 py-3 sm:grid-cols-[135px_1fr] sm:items-baseline sm:gap-3">
                              <div className="font-display text-sm font-bold text-[#06076A]">
                                <span className="mr-2 font-mono text-xs text-[#002CF3]">02</span>
                                Manifest kurir
                              </div>
                              <p className="text-xs leading-relaxed text-[#504B66]">
                                Validasi syarat Cool Box 2-8C serta pratinjau SBBK cetak PDF.
                              </p>
                            </li>
                            <li className="grid gap-1 py-3 sm:grid-cols-[135px_1fr] sm:items-baseline sm:gap-3">
                              <div className="font-display text-sm font-bold text-[#06076A]">
                                <span className="mr-2 font-mono text-xs text-[#002CF3]">03</span>
                                Token 6-digit
                              </div>
                              <p className="text-xs leading-relaxed text-[#504B66]">
                                Kurir mencocokkan kode unik Apoteker penerima sebelum mutasi ditutup.
                              </p>
                            </li>
                          </ol>

                          {metrics.latestAudit && (
                            <div className="rounded-xl border border-[#A6B3D5]/45 bg-[#EEF1FC]/60 p-3.5 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono font-bold text-[#002CF3]">
                                  {metrics.latestAudit.action}
                                </span>
                                <span className="font-mono text-[#504B66]">
                                  {metrics.latestAudit.entity_id} &middot;{' '}
                                  {metrics.latestAudit.actor_name}
                                </span>
                              </div>
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[#504B66]">
                                <span>
                                  Stok Tersedia:{' '}
                                  <strong className="text-[#06076A] tabular-nums">
                                    {metrics.latestAudit.old_values?.available_qty ?? 145} &rarr;{' '}
                                    {metrics.latestAudit.new_values?.available_qty ?? 125}
                                  </strong>
                                </span>
                                <span>
                                  Reserved:{' '}
                                  <strong className="text-[#0F766E] tabular-nums">
                                    {metrics.latestAudit.old_values?.reserved_qty ?? 0} &rarr;{' '}
                                    {metrics.latestAudit.new_values?.reserved_qty ?? 20}
                                  </strong>
                                </span>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Right Column: Wickret Ghost-to-Solid Feature Switcher */}
              <div className="lg:col-span-6">
                <span className="text-sm font-semibold text-[#002CF3]">
                  Alur Kerja Deterministik
                </span>

                <div className="mt-6 flex flex-col gap-3">
                  {SOP_STEPS.map((step, idx) => {
                    const isActive = activeSopStep === idx
                    return (
                      <button
                        key={step.id}
                        type="button"
                        aria-pressed={isActive}
                        onMouseEnter={() => {
                          if (enableRichDesktopMotion) setActiveSopStep(idx)
                        }}
                        onClick={() => setActiveSopStep(idx)}
                        className="group relative flex min-h-[56px] w-full flex-col items-start rounded-2xl px-4 py-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3]"
                      >
                        <div className="flex w-full items-baseline gap-3.5">
                          <span
                            className={cn(
                              'font-mono text-xs font-bold tabular-nums transition-colors',
                              isActive
                                ? 'text-[#002CF3]'
                                : 'text-[#5E6DAA] group-hover:text-[#002CF3]',
                            )}
                          >
                            {step.num}
                          </span>
                          <span
                            className={cn(
                              'font-display text-2xl font-extrabold tracking-[-0.03em] transition-colors sm:text-3xl lg:text-[36px] lg:leading-[1.08]',
                              isActive
                                ? 'text-[#06076A]'
                                : 'text-[#5E6DAA] group-hover:text-[#06076A]',
                            )}
                          >
                            {step.title}
                          </span>
                        </div>

                        <p
                          className={cn(
                            'mt-1.5 pl-8 text-sm leading-relaxed transition-colors',
                            isActive
                              ? 'text-[#504B66]'
                              : 'text-[#5E6DAA] group-hover:text-[#504B66]',
                          )}
                        >
                          {step.summary}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* ====================================================================
           * BAB 6: KEAMANAN & DOKUMENTASI SOP (#dokumentasi-sop, #FDFEFE)
           * ================================================================== */}
          <section
            id="dokumentasi-sop"
            className="scroll-mt-[65px] bg-[#FDFEFE] py-20 sm:scroll-mt-[73px] sm:py-28"
          >
            <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
              <div className="max-w-2xl">
                <h2 className="font-display text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-[-0.04em] text-[#002CF3]">
                  Keamanan
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#504B66] sm:text-lg">
                  Pelindungan distribusi obat publik dari pelanggaran regulasi, alokasi ganda, dan
                  perubahan riwayat stok tanpa jejak.
                </p>
              </div>

              <div className="mt-10 grid gap-6 border-y border-[#A6B3D5]/45 py-8 md:grid-cols-3 md:gap-8">
                <div className="flex items-start gap-3.5">
                  <div className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF1FC] text-[#002CF3]">
                    <ShieldCheck className="size-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#06076A]">
                      Blokir NPP Otomatis
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#504B66]">
                      Obat golongan Narkotika/Psikotropika otomatis tercegah keluar dari rekomendasi
                      redistribusi horizontal.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF1FC] text-[#002CF3]">
                    <Lock className="size-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#06076A]">
                      Penguncian Stok Atomik
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#504B66]">
                      Setiap persetujuan memakai transaksi basis data{' '}
                      <code className="font-mono text-xs text-[#06076A]">lockForUpdate()</code> agar
                      batch sama tidak terbagi ganda.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF1FC] text-[#002CF3]">
                    <FileCheck2 className="size-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#06076A]">
                      Audit Trail Append-Only
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#504B66]">
                      Seluruh pembuatan akun, persetujuan, dan serah terima token tercatat permanen
                      bersama nilai sebelum dan sesudah.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:gap-12">
                <div className="lg:col-span-4">
                  <span className="text-sm font-semibold text-[#002CF3]">Dokumentasi SOP</span>
                  <h3 className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] text-[#06076A]">
                    Aturan teknis &amp; integrasi API
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#504B66]">
                    Ringkasan validasi regulasi, pencegahan race condition, dan autentikasi Laravel
                    Sanctum.
                  </p>
                </div>

                <div className="lg:col-span-8">
                  <Accordion
                    type="single"
                    collapsible
                    className="w-full border-t border-[#A6B3D5]/50"
                  >
                    <AccordionItem
                      value="sop-gate"
                      className="border-b border-[#A6B3D5]/50 px-0"
                    >
                      <AccordionTrigger className="min-h-[56px] py-4 text-left text-sm font-semibold text-[#06076A] hover:text-[#002CF3] sm:text-base">
                        1. Bagaimana sistem mencegah transfer obat Narkotika/Psikotropika dan Cold
                        Chain ilegal?
                      </AccordionTrigger>
                      <AccordionContent className="pb-5 text-sm leading-relaxed text-[#504B66]">
                        Mesin MCDS memeriksa atribut{' '}
                        <code className="font-mono text-xs text-[#06076A]">regulatory_class</code>{' '}
                        dan{' '}
                        <code className="font-mono text-xs text-[#06076A]">is_redistributable</code>{' '}
                        sebelum menghitung skor. Item NPP otomatis masuk daftar terblokir SOP. Item{' '}
                        <code className="font-mono text-xs text-[#06076A]">cold_chain_2_8c</code>{' '}
                        tetap dapat diredistribusikan dengan penanda wajib Cool Box di manifest kurir.
                      </AccordionContent>
                    </AccordionItem>

                    <AccordionItem
                      value="atomic-lock"
                      className="border-b border-[#A6B3D5]/50 px-0"
                    >
                      <AccordionTrigger className="min-h-[56px] py-4 text-left text-sm font-semibold text-[#06076A] hover:text-[#002CF3] sm:text-base">
                        2. Bagaimana pencegahan race condition saat dua Puskesmas meminta batch
                        sama?
                      </AccordionTrigger>
                      <AccordionContent className="pb-5 text-sm leading-relaxed text-[#504B66]">
                        Pengajuan langsung memindahkan unit dari{' '}
                        <code className="font-mono text-xs text-[#06076A]">available_qty</code> ke{' '}
                        <code className="font-mono text-xs text-[#06076A]">reserved_qty</code>. Di
                        backend PostgreSQL, mutasi dibungkus{' '}
                        <code className="font-mono text-xs text-[#06076A]">DB::transaction()</code>{' '}
                        dan{' '}
                        <code className="font-mono text-xs text-[#06076A]">lockForUpdate()</code>.
                      </AccordionContent>
                    </AccordionItem>

                    <AccordionItem
                      value="env-switch"
                      className="border-b border-[#A6B3D5]/50 px-0"
                    >
                      <AccordionTrigger className="min-h-[56px] py-4 text-left text-sm font-semibold text-[#06076A] hover:text-[#002CF3] sm:text-base">
                        3. Bagaimana arsitektur integrasi API Laravel Sanctum pada sistem ini?
                      </AccordionTrigger>
                      <AccordionContent className="pb-5 text-sm leading-relaxed text-[#504B66]">
                        Frontend terhubung ke backend Laravel melalui{' '}
                        <code className="font-mono text-xs text-[#06076A]">VITE_API_URL</code> pada
                        berkas <code className="font-mono text-xs text-[#06076A]">.env</code> dengan
                        autentikasi token Sanctum dan kontrak terstandar di{' '}
                        <code className="font-mono text-xs text-[#06076A]">serviceAdapter.js</code>.
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              </div>
            </div>
          </section>
        </motion.main>
      </div>

      {/* ========================================================================
       * BAB 7: FOOTER CTA SOFT PERIWINKLE (#EEF1FC)
       * ====================================================================== */}
      <footer className="border-t border-[#A6B3D5]/45 bg-[#EEF1FC] pb-12 pt-20 sm:pb-14 sm:pt-28">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-[clamp(2.25rem,5.5vw,4.25rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[#002CF3]">
              Mulai Orkestrasi
              <br />
              <span className="text-[#06076A]">Stok Puskesmas</span>
            </h2>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                className="min-h-[48px] gap-2.5 rounded-full bg-[#002CF3] px-8 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(0,44,243,0.2)] hover:bg-[#06076A] focus-visible:ring-[#002CF3]"
              >
                <Link to="/login">
                  <span>Masuk ke Sistem</span>
                  <ArrowRight data-icon="inline-end" aria-hidden="true" />
                </Link>
              </Button>

              <Button
                asChild
                variant="outline"
                className="min-h-[48px] rounded-full border-[#A6B3D5] bg-white px-7 text-sm font-semibold text-[#06076A] hover:border-[#002CF3] hover:text-[#002CF3] focus-visible:ring-[#002CF3]"
              >
                <a href="#core-tech" onClick={(e) => scrollToSection(e, 'core-tech')}>
                  Lihat Alur SOP
                </a>
              </Button>
            </div>
          </div>

          <div className="mt-16 flex flex-col gap-2 border-t border-[#A6B3D5]/45 pt-6 text-xs text-[#504B66] sm:flex-row sm:items-center sm:justify-between">
            <span>PALUNG-OS &middot; Dinas Kesehatan Kota Semarang</span>
            <span>Web Application Competition TECHCOMFEST 2027</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
