import {
  ArrowDown,
  ArrowRight,
  Ban,
  Building2,
  Database,
  KeyRound,
  Menu,
  PackageCheck,
  ShieldCheck,
  Snowflake,
  Truck,
  UserCheck,
  X,
} from 'lucide-react'
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { BrandMark } from '@/components/ui/BrandMark'
import { Button } from '@/components/ui/Button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { authService, publicService, USE_MOCK } from '@/lib/serviceAdapter'
import { cn, daysToExpiry, STATUS_META } from '@/lib/utils'
import { INITIAL_SEED } from '@/mock/seedData'
import { useAuthStore } from '@/stores/useAuthStore'

const QUICK_ACCESS_ROLES = [
  {
    id: 1,
    buttonLabel: 'Admin Dinkes',
    accountName: 'dr. Hendra Wijaya, M.Kes',
    scope: 'Command Center & Audit Wilayah',
    tag: 'Dinkes',
    Icon: Building2,
  },
  {
    id: 2,
    buttonLabel: 'Apoteker (Defisit)',
    accountName: 'Apt. Rina Marlina, S.Farm',
    scope: 'Pkm. Tlogosari · Stok Kritis',
    tag: 'Penerima',
    Icon: UserCheck,
  },
  {
    id: 3,
    buttonLabel: 'Apoteker (Donor)',
    accountName: 'Apt. Dimas Pratama, S.Farm',
    scope: 'Pkm. Banyumanik · Surplus',
    tag: 'Donor',
    Icon: PackageCheck,
  },
  {
    id: 4,
    buttonLabel: 'Kurir Logistik',
    accountName: 'Budi Santoso',
    scope: 'Manifest & Token 6-Digit',
    tag: 'Kurir',
    Icon: Truck,
  },
]

const NETWORK_COORDS = {
  1: { x: 50, y: 18, short: 'DINKES', status: 'aman', isHub: true },
  2: { x: 80, y: 46, short: 'TLG', status: 'kritis', isHub: false },
  3: { x: 46, y: 82, short: 'BYM', status: 'surplus', isHub: false },
  4: { x: 68, y: 66, short: 'GYM', status: 'surplus', isHub: false },
  5: { x: 18, y: 52, short: 'NGN', status: 'kritis', isHub: false },
}

const ADVANTAGES = [
  {
    title: 'Buffer Stok Penyangga 14 Hari',
    description:
      'Setiap rekomendasi membatasi jumlah donor agar gudang pengirim tetap menyimpan stok aman minimal 14 hari pemakaian.',
    Icon: ShieldCheck,
    circleClass: 'bg-lime text-ink',
  },
  {
    title: 'Guardrail Blokir NPP Otomatis',
    description:
      'Obat golongan Narkotika dan Psikotropika dikecualikan otomatis sebelum perhitungan skor agar patuh aturan pelaporan SIPNAP.',
    Icon: Ban,
    circleClass: 'bg-lime-soft text-ink',
  },
  {
    title: 'Prioritas FEFO & Cold Chain 2-8C',
    description:
      'Batch dengan sisa umur simpan pendek diprioritaskan lebih dulu dan item dingin otomatis menandai syarat Cool Box pada manifest.',
    Icon: Snowflake,
    circleClass: 'bg-lime-soft text-ink',
  },
  {
    title: 'Serah Terima Token 6-Digit',
    description:
      'Stok dikunci atomik saat pengajuan dibuat dan mutasi tercatat ke buku audit permanen hanya setelah token kurir cocok.',
    Icon: KeyRound,
    circleClass: 'bg-lime text-ink',
  },
]

function getDefaultRouteForRole(role) {
  if (role === 'admin_dinkes') return '/dinkes/command-center'
  if (role === 'apoteker') return '/apoteker/inventaris'
  if (role === 'kurir') return '/kurir/tugas'
  return '/login'
}

/**
 * Four-point geometric star mark matching the editorial Dribbble hero motif.
 */
function FourPointStar({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('inline-block shrink-0', className)}
    >
      <path
        d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * Interactive SVG chart allowing click/hover inspection across real seed batches.
 */
function InteractiveDoiSparkline({ series, selectedIndex, onSelectIndex }) {
  const gradId = useId()
  const width = 260
  const height = 74
  const pad = 8
  const safeSeries =
    series.length >= 2
      ? series
      : [
        { batch: 'SAMPLE-A', doi: 10 },
        { batch: 'SAMPLE-B', doi: 24 },
      ]
  const values = safeSeries.map((s) => s.doi)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1

  const coords = safeSeries.map((item, idx) => {
    const x = pad + (idx / (safeSeries.length - 1)) * (width - pad * 2)
    const y = height - pad - ((item.doi - min) / range) * (height - pad * 2)
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), item, idx }
  })

  const points = coords.map((c) => `${c.x},${c.y}`).join(' ')
  const area = `${pad},${height} ${points} ${width - pad},${height}`
  const activeIdx = selectedIndex ?? 0

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-20 w-full overflow-visible"
      role="img"
      aria-label="Grafik kecukupan hari stok antar batch simulasi"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#DDF756" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#DDF756" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <line
        x1={pad}
        y1={20}
        x2={width - pad}
        y2={20}
        stroke="rgba(255,255,255,0.08)"
        strokeDasharray="3 3"
      />
      <line
        x1={pad}
        y1={46}
        x2={width - pad}
        y2={46}
        stroke="rgba(255,255,255,0.08)"
        strokeDasharray="3 3"
      />
      <polygon points={area} fill={`url(#${gradId})`} />
      <polyline
        fill="none"
        stroke="#DDF756"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      {coords.map(({ x, y, item, idx }) => {
        const isActive = idx === activeIdx
        return (
          <g
            key={item.batch}
            role="button"
            tabIndex={0}
            aria-label={`Batch ${item.batch} DOI ${item.doi} hari`}
            onMouseEnter={() => onSelectIndex(idx)}
            onFocus={() => onSelectIndex(idx)}
            onClick={() => onSelectIndex(idx)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelectIndex(idx)
              }
            }}
            className="cursor-pointer focus:outline-none"
          >
            <circle cx={x} cy={y} r={11} fill="transparent" />
            <circle
              cx={x}
              cy={y}
              r={isActive ? 4.6 : 2.8}
              fill={isActive ? '#FFFFFF' : '#DDF756'}
              stroke="#DDF756"
              strokeWidth={isActive ? 2 : 0}
            />
          </g>
        )
      })}
    </svg>
  )
}

function buildSeedMetrics(source = INITIAL_SEED) {
  const facilities = source.facilities || []
  const medicines = source.medicines || []
  const medicineBatches = source.medicineBatches || []
  const redistributionRequests = source.redistributionRequests || []
  const auditCount = source.auditCount ?? source.auditLogs?.length ?? 0

  const puskesmasCount = facilities.filter(
    (f) => f.type === 'puskesmas',
  ).length
  const batchCount = medicineBatches.length
  const medicineCount = medicines.length
  const nppMedicines = medicines.filter((m) => !m.is_redistributable)
  const nppBlockedCount = nppMedicines.length
  const nppBlockedNames = nppMedicines.map((m) => m.generic_name).join(', ')

  const statusCounts = { kritis: 0, waspada: 0, aman: 0, surplus: 0 }

  const batchDoiSeries = medicineBatches.map((b) => {
    const avail = Math.max(0, b.physical_qty - (b.reserved_qty || 0))
    const doi = Math.floor(avail / b.average_daily_usage)
    const daysLeft = daysToExpiry(b.expiry_date)
    const fac = facilities.find((f) => f.id === b.facility_id)

    let statusKey = 'surplus'
    if (doi <= 7) statusKey = 'kritis'
    else if (doi <= 14 || daysLeft <= 120) statusKey = 'waspada'
    else if (doi <= 45) statusKey = 'aman'

    statusCounts[statusKey] += 1
    return {
      id: b.id,
      batch: b.batch_number,
      doi,
      facilityId: b.facility_id,
      facilityName: fac?.name || '-',
      statusKey,
    }
  })

  const facilityTelemetry = facilities.map((fac) => {
    const coord = NETWORK_COORDS[fac.id] || {
      x: 50,
      y: 50,
      short: fac.code,
      status: 'aman',
      isHub: false,
    }
    const facBatches = batchDoiSeries.filter((b) => b.facilityId === fac.id)
    const kritisCount = facBatches.filter((b) => b.statusKey === 'kritis').length
    return {
      ...fac,
      ...coord,
      batchTotal: facBatches.length,
      kritisCount,
    }
  })

  const activeFeed = redistributionRequests.map((req) => {
    const donor = facilities.find((f) => f.id === req.donor_facility_id)
    const receiver = facilities.find(
      (f) => f.id === req.receiver_facility_id,
    )
    const med = medicines.find((m) => m.id === req.medicine_id)
    return { ...req, donor, receiver, med }
  })

  return {
    puskesmasCount,
    batchCount,
    medicineCount,
    nppBlockedCount,
    nppBlockedNames,
    auditCount,
    ...statusCounts,
    batchDoiSeries,
    facilityTelemetry,
    activeFeed,
  }
}

const NAV_ITEMS = [
  { id: 'keunggulan', label: 'Keunggulan', href: '#keunggulan' },
  { id: 'core-tech', label: 'Mesin SOP', href: '#core-tech' },
  { id: 'dokumentasi-sop', label: 'Dokumentasi', href: '#dokumentasi-sop' },
]

function resolveActiveNavSection(currentScrollY) {
  if (currentScrollY < 140) return null

  const nearBottom =
    window.innerHeight + currentScrollY >= document.documentElement.scrollHeight - 40
  if (nearBottom) return NAV_ITEMS[NAV_ITEMS.length - 1].id

  const threshold = 180
  let matched = null
  for (const item of NAV_ITEMS) {
    const el = document.getElementById(item.id)
    if (el && el.getBoundingClientRect().top <= threshold) {
      matched = item.id
    }
  }
  return matched
}

function LandingNavbar() {
  const shouldReduceMotion = useReducedMotion()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [activeNav, setActiveNav] = useState(null)
  const [hoveredNav, setHoveredNav] = useState(null)
  const [demoHovered, setDemoHovered] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const headerRef = useRef(null)
  const menuBtnRef = useRef(null)
  const scrollAnimRef = useRef(null)
  const isProgrammaticScrollRef = useRef(false)

  useEffect(() => {
    return () => {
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
  const springTransition = shouldReduceMotion
    ? { duration: 0 }
    : { type: 'spring', stiffness: 420, damping: 32 }
  const tweenTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
  const mobileMenuTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }

  function handleSectionScroll(event, targetId, navId = null) {
    event.preventDefault()
    setActiveNav(navId)
    setHoveredNav(null)
    setMobileOpen(false)

    const isTopTarget = targetId === 'main-content'
    const targetEl = isTopTarget ? null : document.getElementById(targetId)
    if (!isTopTarget && !targetEl) return

    window.history.replaceState(null, '', `#${targetId}`)

    const headerClearance = 92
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
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        window.scrollTo({ top: latest, behavior: 'instant' })
      },
      onComplete: () => {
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
            className="fixed inset-0 z-30 bg-slate-950/25 backdrop-blur-[2px] lg:hidden"
          />
        )}
      </AnimatePresence>

      <header
        ref={headerRef}
        className="pointer-events-none sticky top-0 z-40 h-[74px] overflow-visible px-3 pt-3 sm:h-[78px] sm:px-6 sm:pt-4"
      >
        <div
          className={cn(
            'pointer-events-auto mx-auto flex flex-col border py-1.5 pl-3 pr-2 text-white transition-[border-radius,max-width,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:pl-4 sm:pr-2.5',
            mobileOpen ? 'rounded-[24px] lg:rounded-[30px]' : 'rounded-[30px]',
            scrolled
              ? 'max-w-[1088px] border-white/15 bg-ink/95 shadow-[0_18px_40px_rgba(11,17,32,0.28)] backdrop-blur-md'
              : 'max-w-6xl border-white/10 bg-ink shadow-[0_12px_32px_rgba(11,17,32,0.22)]',
          )}
        >
          {/* Top Capsule Row */}
          <div className="flex min-h-[48px] w-full items-center justify-between gap-2">
          <a
            href="#main-content"
            aria-label="PALUNG-OS Beranda"
            onClick={(event) => handleSectionScroll(event, 'main-content', null)}
            className="inline-flex min-h-[44px] min-w-0 shrink-0 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
          >
            <BrandMark subtitle="Tata Kelola Obat" size="sm" tone="dark" />
          </a>

          {/* Desktop Nav Links with Framer Motion Sliding Pill Indicator */}
          <nav
            aria-label="Navigasi halaman utama"
            onMouseLeave={() => setHoveredNav(null)}
            className="hidden items-center gap-1 rounded-full bg-white/[0.04] p-1 lg:flex"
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
                    'relative inline-flex min-h-[44px] items-center rounded-full px-4 text-sm font-medium transition-colors duration-150',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime',
                    isHighlighted ? 'text-white' : 'text-slate-300 hover:text-white',
                  )}
                >
                  {isHighlighted && (
                    <motion.span
                      layoutId="landing-navbar-indicator"
                      aria-hidden="true"
                      transition={springTransition}
                      className="absolute inset-0 rounded-full border border-white/15 bg-white/[0.14]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    {isActive && (
                      <span className="size-1.5 rounded-full bg-lime" aria-hidden="true" />
                    )}
                    <span>{item.label}</span>
                  </span>
                </a>
              )
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span className="hidden items-center rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 xl:inline-flex">
              <span>{USE_MOCK ? 'Simulasi: Dinkes Kab/Kota' : 'Terhubung: Dinkes API'}</span>
            </span>

            <Link
              to="/login"
              className={cn(
                'min-h-[44px] items-center justify-center rounded-full border border-white/20 bg-white/[0.08] px-3.5 text-xs font-medium text-white transition-colors hover:bg-white hover:text-ink sm:px-4 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime',
                mobileOpen ? 'hidden lg:inline-flex' : 'inline-flex',
              )}
            >
              Masuk
            </Link>

            <a
              href="#demo-akses"
              aria-label="Akses Demo"
              onClick={(event) => handleSectionScroll(event, 'demo-akses')}
              onMouseEnter={() => setDemoHovered(true)}
              onMouseLeave={() => setDemoHovered(false)}
              onFocus={() => setDemoHovered(true)}
              onBlur={() => setDemoHovered(false)}
              className={cn(
                'group min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-lime px-4 text-sm font-semibold text-ink shadow-sm transition-colors hover:bg-lime-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                mobileOpen ? 'hidden lg:inline-flex' : 'hidden sm:inline-flex',
              )}
            >
              <span className="relative inline-flex h-5 w-[86px] items-center justify-center overflow-hidden">
                <motion.span
                  initial={false}
                  animate={{
                    y: !shouldReduceMotion && demoHovered ? -22 : 0,
                    opacity: !shouldReduceMotion && demoHovered ? 0 : 1,
                  }}
                  transition={tweenTransition}
                  className="inline-block whitespace-nowrap"
                >
                  Akses Demo
                </motion.span>
                {!shouldReduceMotion && (
                  <motion.span
                    initial={false}
                    aria-hidden="true"
                    animate={{
                      y: demoHovered ? 0 : 22,
                      opacity: demoHovered ? 1 : 0,
                    }}
                    transition={tweenTransition}
                    className="absolute inset-0 flex items-center justify-center whitespace-nowrap"
                  >
                    Uji 3 Role
                  </motion.span>
                )}
              </span>
              <ArrowRight
                className="size-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>

            <button
              ref={menuBtnRef}
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="landing-mobile-menu"
              aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 text-xs font-medium text-white transition-colors hover:bg-white/[0.16] lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              <motion.span
                key={mobileOpen ? 'close' : 'open'}
                initial={
                  shouldReduceMotion
                    ? false
                    : { rotate: mobileOpen ? -90 : 90, opacity: 0.4, scale: 0.85 }
                }
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
                }
                className="inline-flex items-center justify-center"
              >
                {mobileOpen ? (
                  <X className="size-4" aria-hidden="true" />
                ) : (
                  <Menu className="size-4" aria-hidden="true" />
                )}
              </motion.span>
              <span className="sr-only sm:not-sr-only">
                {mobileOpen ? 'Tutup' : 'Menu'}
              </span>
            </button>
          </div>
        </div>

        {/* Morphing Capsule Expanded Body (< lg only) */}
        <AnimatePresence initial={false}>
          {mobileOpen && (
            <motion.div
              id="landing-mobile-menu"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={mobileMenuTransition}
              className="overflow-hidden lg:hidden"
            >
              <motion.div
                initial={shouldReduceMotion ? false : { y: -4, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { y: -4, opacity: 0 }}
                transition={mobileMenuTransition}
                className="flex flex-col gap-2.5 px-1 pb-2 pt-3"
              >
                <nav
                  aria-label="Navigasi seluler"
                  onMouseLeave={() => setHoveredNav(null)}
                  className="grid grid-cols-3 gap-1 rounded-full bg-white/[0.06] p-1"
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
                          'relative inline-flex min-h-[44px] items-center justify-center rounded-full px-1.5 text-center text-xs font-medium whitespace-nowrap transition-colors sm:px-3 sm:text-sm',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime',
                          isHighlighted ? 'text-white' : 'text-slate-300 hover:text-white',
                        )}
                      >
                        {isHighlighted && (
                          <motion.span
                            layoutId="landing-navbar-mobile-indicator"
                            aria-hidden="true"
                            transition={springTransition}
                            className="absolute inset-0 rounded-full border border-white/15 bg-white/[0.14]"
                          />
                        )}
                        <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
                          {isActive && (
                            <span className="size-1.5 shrink-0 rounded-full bg-lime" aria-hidden="true" />
                          )}
                          <span className="truncate">{item.label}</span>
                        </span>
                      </a>
                    )
                  })}
                </nav>

                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/20 bg-white/[0.08] px-4 text-xs font-medium text-white transition-colors hover:bg-white hover:text-ink sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
                  >
                    Masuk
                  </Link>
                  <a
                    href="#demo-akses"
                    onClick={(event) => handleSectionScroll(event, 'demo-akses')}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-lime px-4 text-xs font-semibold text-ink shadow-sm transition-colors hover:bg-lime-hover sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span>Akses Demo</span>
                    <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
    </>
  )
}

const SEED_METRICS = buildSeedMetrics()

export function LandingPage() {
  const setSession = useAuthStore((s) => s.setSession)
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)

  const [selectedNodeId, setSelectedNodeId] = useState(2)
  const [selectedChartIdx, setSelectedChartIdx] = useState(0)

  const [metrics, setMetrics] = useState(SEED_METRICS)

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    publicService
      .getOverview()
      .then((data) => {
        if (active && data) {
          setMetrics(buildSeedMetrics(data))
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  const topTransfer = metrics.activeFeed[0]
  const chartSeries = metrics.batchDoiSeries.slice(0, 8)
  const activeChartPoint = chartSeries[selectedChartIdx] || chartSeries[0]
  const selectedNode =
    metrics.facilityTelemetry.find((f) => f.id === selectedNodeId) ||
    metrics.facilityTelemetry[0]

  async function handleDemoLogin(userId) {
    setSubmitting(true)
    try {
      const session = await authService.loginDemo(userId)
      setSession(session)
      toast.success(`Sesi simulasi aktif: ${session.user.name}`)
      navigate(getDefaultRouteForRole(session.user.role), { replace: true })
    } catch (err) {
      toast.error(err.message || 'Gagal memuat akun simulasi.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      {/* 1. Floating Pill Navbar (Dribbble 24920157 Interaction + Void Ink + Lime Accent) */}
      <LandingNavbar />

      <main id="main-content" tabIndex={-1}>
        {/* 2. Rounded Hero Banner (Electric Lime-Mint #DDF756) */}
        <section className="overflow-x-clip px-4 pt-4 sm:px-6 sm:pt-6">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] border border-lime-border/80 bg-lime px-6 py-9 shadow-sm sm:px-10 sm:py-12 lg:overflow-visible lg:px-14 lg:py-14">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-8">
              {/* Hero Left */}
              <div className="flex min-w-0 flex-col gap-5 lg:col-span-6">
                <div>
                  <span className="inline-flex items-center rounded-full border border-ink/15 bg-ink/[0.06] px-3 py-1 text-xs font-medium tracking-wide text-ink">
                    SDG 16 &middot; Tata Kelola Obat Publik
                  </span>
                </div>

                <h1 className="font-heading text-[36px] font-semibold leading-[1.06] tracking-[-0.03em] text-ink sm:text-5xl lg:text-[54px]">
                  <span className="inline-flex items-center gap-2.5">
                    <span>Orkestrasi Stok</span>
                    <FourPointStar className="size-6 sm:size-7" />
                  </span>
                  <br />
                  <span>Obat Tanpa Krisis</span>
                </h1>

                <p className="max-w-[440px] text-[15px] font-normal leading-relaxed text-ink/80 sm:text-base">
                  Dinas Kesehatan dan Apoteker mencegah kekosongan obat serta pemborosan kedaluwarsa
                  di {metrics.puskesmasCount} Puskesmas simulasi melalui transfer horizontal terukur.
                </p>

                <div className="flex flex-col items-start gap-3 pt-1">
                  <Button
                    variant="ink"
                    size="lg"
                    asChild
                    className="rounded-full px-7 text-sm font-medium"
                  >
                    <a href="#demo-akses">
                      <span>Uji Demo 3 Role</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </a>
                  </Button>

                  <a
                    href="#core-tech"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink/85 transition-colors hover:text-ink"
                  >
                    <span>Pelajari Mesin SOP</span>
                    <ArrowDown className="size-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Hero Right: Two Tilted Dimensional Preview Cards */}
              <div className="relative flex min-w-0 flex-col gap-4 lg:col-span-6 lg:block lg:h-[395px] lg:-mr-6">
                {/* Back Dark Card: Feed Transaksi Simulasi */}
                <div className="rounded-[24px] border border-white/10 bg-ink p-4 text-white shadow-float-dark sm:p-5 lg:-mt-4 lg:ml-auto lg:w-[88%] lg:rotate-[2.5deg]">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-lime">
                      Feed Transaksi Simulasi
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
                      {metrics.activeFeed.length} aktif
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {metrics.activeFeed.map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-semibold text-white">
                            {req.med?.generic_name}
                          </div>
                          <div className="truncate text-[11px] font-normal text-slate-300">
                            {req.donor?.name.replace('Puskesmas ', '')} &rarr;{' '}
                            {req.receiver?.name.replace('Puskesmas ', '')} &middot;{' '}
                            {req.approved_qty || req.requested_qty} {req.med?.unit}
                          </div>
                        </div>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium',
                            req.status === 'completed'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'bg-teal-500/25 text-teal-200',
                          )}
                        >
                          {req.status === 'completed' ? 'SELESAI' : 'IN TRANSIT'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Front White Card: Interactive Network Topology */}
                <div className="rounded-[24px] border border-slate-200/90 bg-white p-4 text-ink shadow-float-lg sm:p-5 lg:absolute lg:-bottom-6 lg:-left-2 lg:z-10 lg:w-[80%] lg:-rotate-[2.5deg]">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-heading text-sm font-semibold tracking-tight text-ink">
                      Topologi Simpul Jaringan
                    </span>
                    <Badge variant="default" className="rounded-full font-medium">
                      Klik simpul untuk cek unit
                    </Badge>
                  </div>

                  <div className="relative h-32 w-full rounded-2xl bg-mist sm:h-36">
                    <svg
                      viewBox="0 0 100 100"
                      className="size-full"
                      role="img"
                      aria-label="Diagram interaktif topologi jaringan redistribusi Puskesmas"
                    >
                      {metrics.facilityTelemetry
                        .filter((n) => !n.isHub)
                        .map((node) => (
                          <line
                            key={`hub-${node.id}`}
                            x1={50}
                            y1={18}
                            x2={node.x}
                            y2={node.y}
                            stroke="#CBD5E1"
                            strokeWidth="0.7"
                          />
                        ))}
                      <line
                        x1={68}
                        y1={66}
                        x2={80}
                        y2={46}
                        stroke="#0F766E"
                        strokeWidth="1.6"
                        strokeDasharray="2.5 2"
                        className="animate-corridor-flow"
                      />
                      <line
                        x1={46}
                        y1={82}
                        x2={80}
                        y2={46}
                        stroke="#0F766E"
                        strokeOpacity="0.45"
                        strokeWidth="1.1"
                        strokeDasharray="1.5 2"
                        className="animate-corridor-flow"
                      />

                      {metrics.facilityTelemetry.map((node) => {
                        const meta = STATUS_META[node.status] || STATUS_META.aman
                        const fill = node.isHub ? '#0B1120' : meta.hex
                        const isSelected = selectedNode?.id === node.id
                        return (
                          <g
                            key={node.id}
                            role="button"
                            tabIndex={0}
                            aria-label={`Pilih simpul ${node.name}`}
                            onClick={() => setSelectedNodeId(node.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                setSelectedNodeId(node.id)
                              }
                            }}
                            className="cursor-pointer focus:outline-none"
                          >
                            <circle cx={node.x} cy={node.y} r={10} fill="transparent" />
                            {isSelected && (
                              <circle
                                cx={node.x}
                                cy={node.y}
                                r={node.isHub ? 7.4 : 6.6}
                                fill="none"
                                stroke="#0F766E"
                                strokeWidth="1.1"
                              />
                            )}
                            <circle
                              cx={node.x}
                              cy={node.y}
                              r={node.isHub ? 4.6 : 3.8}
                              fill={fill}
                              stroke="#FFFFFF"
                              strokeWidth="1.2"
                            />
                            <text
                              x={node.x}
                              y={node.y + 9.5}
                              textAnchor="middle"
                              fontSize="4.2"
                              fontFamily="JetBrains Mono, monospace"
                              fill="#0B1120"
                              fontWeight={isSelected ? '600' : '500'}
                            >
                              {node.short}
                            </text>
                          </g>
                        )
                      })}
                    </svg>
                  </div>

                  {selectedNode && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
                      <div className="min-w-0 truncate text-ink-muted">
                        <span className="font-semibold text-ink">{selectedNode.name}:</span>{' '}
                        {selectedNode.batchTotal > 0
                          ? `${selectedNode.batchTotal} batch (${selectedNode.kritisCount} kritis)`
                          : 'Koordinator Dinkes'}
                      </div>
                      {topTransfer && (
                        <span className="shrink-0 font-mono text-[11px] font-medium text-brand-700">
                          MCDS {topTransfer.recommendation_score}/100
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Single Unified Demo Quick-Akses 3 Role Strip */}
        <section id="demo-akses" className="scroll-mt-20 mx-auto max-w-6xl px-4 pt-9 sm:px-6 sm:pt-12">
          <Card className="rounded-[24px] border-slate-200/70 bg-mist shadow-none">
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3.5">
              <div>
                <CardTitle className="font-heading text-lg font-semibold tracking-[-0.015em] text-ink">
                  Demo Quick-Akses 3 Role
                </CardTitle>
                <CardDescription className="text-xs text-ink-muted">
                  Pilih peran juri untuk masuk langsung ke ruang kerja dengan dataset simulasi lokal.
                </CardDescription>
              </div>
              <Badge variant="outline" className="rounded-full px-3 py-0.5 font-medium">
                Data Simulasi
              </Badge>
            </CardHeader>

            <CardContent>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {QUICK_ACCESS_ROLES.map((role) => {
                  const Icon = role.Icon
                  return (
                    <button
                      key={role.id}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemoLogin(role.id)}
                      aria-label={role.buttonLabel}
                      className="group flex min-h-[78px] flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-colors duration-150 hover:border-ink hover:bg-ink hover:text-white disabled:opacity-60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 font-heading text-sm font-semibold tracking-tight">
                          <Icon
                            className="size-4 shrink-0 text-brand-700 group-hover:text-lime"
                            aria-hidden="true"
                          />
                          <span>{role.buttonLabel}</span>
                        </span>
                        <span className="rounded-full bg-mist px-2 py-0.5 text-[11px] font-medium text-ink-muted group-hover:bg-white/10 group-hover:text-lime">
                          {role.tag}
                        </span>
                      </div>
                      <div className="mt-2.5 flex flex-col gap-0.5">
                        <div className="truncate text-xs font-medium text-ink group-hover:text-white">
                          {role.accountName}
                        </div>
                        <div className="truncate text-[11px] text-ink-muted group-hover:text-slate-300">
                          {role.scope}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* 4. Dark Navy Callout Banner + Floating Live Compliance Card */}
        <section className="overflow-x-clip px-4 py-12 sm:px-6 sm:py-16">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-ink px-6 py-10 text-white sm:px-10 sm:py-12 lg:overflow-visible lg:px-14 lg:py-14">
            <svg
              aria-hidden="true"
              viewBox="0 0 600 260"
              fill="none"
              className="pointer-events-none absolute -left-16 bottom-0 h-56 w-[420px] opacity-20"
            >
              <path
                d="M10 210C95 95 190 220 285 110C360 22 455 130 580 40"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>

            <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="flex flex-col items-start gap-4 lg:col-span-6">
                <Badge
                  variant="lime"
                  className="rounded-full border-white/15 bg-white/10 font-medium text-lime"
                >
                  Transparansi Publik
                </Badge>
                <h2 className="font-heading text-3xl font-semibold leading-[1.12] tracking-[-0.025em] text-white sm:text-4xl">
                  Kendali Penuh Jaringan Distribusi Obat Daerah
                </h2>
                <p className="max-w-md text-sm font-normal leading-relaxed text-slate-300 sm:text-base">
                  Pantau kesiapan stok lintas Puskesmas, kepatuhan blokir NPP, dan bukti serah
                  terima kurir dari satu konsol daerah.
                </p>
                <Button
                  variant="lime"
                  size="lg"
                  disabled={submitting}
                  onClick={() => handleDemoLogin(1)}
                  className="mt-1 rounded-full px-6 text-sm font-medium"
                >
                  <span>Masuk Command Center</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>

              <div className="lg:col-span-6">
                <Card className="rounded-[24px] border-slate-200/90 bg-white shadow-float-lg lg:-my-8">
                  <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                    <CardTitle className="font-heading text-sm font-semibold text-ink">
                      Indikator Kepatuhan Real-Time
                    </CardTitle>
                    <Badge variant="secondary" className="rounded-full font-medium">
                      Data Simulasi
                    </Badge>
                  </CardHeader>

                  <CardContent className="pt-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl bg-mist p-4">
                        <div className="text-xs font-medium text-ink-muted">
                          Faskes Terhubung
                        </div>
                        <div className="mt-1 font-heading text-xl font-semibold tabular-nums tracking-[-0.02em] text-ink xl:text-[22px]">
                          {metrics.puskesmasCount} Puskesmas
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-muted">
                          Pemantauan DOI harian aktif
                        </div>
                      </div>

                      <div className="rounded-2xl bg-mist p-4">
                        <div className="text-xs font-medium text-ink-muted">
                          Stok Dalam Pantauan
                        </div>
                        <div className="mt-1 font-heading text-xl font-semibold tabular-nums tracking-[-0.02em] text-brand-700 xl:text-[22px]">
                          {metrics.batchCount} Batch Aktif
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-muted">
                          Dari {metrics.medicineCount} item obat master
                        </div>
                      </div>

                      <div className="rounded-2xl bg-mist p-4">
                        <div className="text-xs font-medium text-ink-muted">
                          Blokir Regulasi NPP
                        </div>
                        <div className="mt-1 font-heading text-xl font-semibold tabular-nums tracking-[-0.02em] text-status-critical xl:text-[22px]">
                          {metrics.nppBlockedCount} Terblokir
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-ink-muted">
                          {metrics.nppBlockedNames} dicegah otomatis
                        </div>
                      </div>

                      <div className="rounded-2xl bg-mist p-4">
                        <div className="text-xs font-medium text-ink-muted">
                          Integritas Audit
                        </div>
                        <div className="mt-1 whitespace-nowrap font-heading text-xl font-semibold tabular-nums tracking-[-0.02em] text-status-safe xl:text-[22px]">
                          100% Append-Only
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-muted">
                          {metrics.auditCount} entri audit tercatat awal
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Asymmetric 1 + 2x2 Grid ("Keunggulan Tata Kelola") */}
        <section id="keunggulan" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="flex flex-col gap-3 lg:col-span-4">
              <span className="text-xs font-semibold tracking-wide text-brand-700">
                Keunggulan Tata Kelola
              </span>
              <h2 className="font-heading text-2xl font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[32px]">
                Kendali Ketat di Setiap Transfer Obat
              </h2>
              <p className="text-sm font-normal leading-relaxed text-ink-muted">
                Dirancang agar unit yang kekurangan tertolong tepat waktu tanpa mengurangi stok
                pengaman Puskesmas pengirim.
              </p>
            </div>

            <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:col-span-8">
              {ADVANTAGES.map((adv) => {
                const Icon = adv.Icon
                return (
                  <div key={adv.title} className="flex flex-col items-start gap-2.5">
                    <div
                      className={cn(
                        'flex size-11 items-center justify-center rounded-full border border-lime-border',
                        adv.circleClass,
                      )}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-heading text-lg font-semibold tracking-tight text-ink">
                      {adv.title}
                    </h3>
                    <p className="text-sm font-normal leading-relaxed text-ink-muted">
                      {adv.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 6. Unified Core Tech Showcase + SOP Accordion */}
        <section id="core-tech" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="mb-8 flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wide text-brand-700">
              Mesin SOP &amp; Algoritma
            </span>
            <h2 className="font-heading text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[32px]">
              Cara Kerja Orkestrasi PALUNG-OS
            </h2>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
            {/* Left: Single Interactive DOI Chart + Status Summary */}
            <div className="lg:col-span-6">
              <div className="rounded-[24px] bg-ink p-6 text-white shadow-float-dark">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-lime">
                      Deteksi Kekosongan Dini (FEFO)
                    </div>
                    <div className="font-heading text-lg font-semibold tracking-tight text-white">
                      Profil Kecukupan Harian (DOI)
                    </div>
                  </div>
                  <span className="rounded-full bg-red-500/20 px-2.5 py-0.5 font-mono text-[11px] font-medium text-red-200">
                    {metrics.kritis} KRITIS
                  </span>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <InteractiveDoiSparkline
                    series={chartSeries}
                    selectedIndex={selectedChartIdx}
                    onSelectIndex={setSelectedChartIdx}
                  />
                  {activeChartPoint && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                      <span className="text-slate-300">
                        <span className="font-mono font-medium text-white">
                          {activeChartPoint.batch}
                        </span>{' '}
                        &middot; {activeChartPoint.facilityName.replace('Puskesmas ', 'Pkm. ')}
                      </span>
                      <span
                        className={cn(
                          'font-medium',
                          activeChartPoint.doi <= 7 ? 'text-red-300' : 'text-lime',
                        )}
                      >
                        DOI {activeChartPoint.doi} hari (
                        {activeChartPoint.doi <= 7 ? 'Butuh Donor' : 'Terpantau'})
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-white/[0.05] px-2 py-2.5">
                    <div className="font-heading text-base font-semibold tabular-nums text-red-300">
                      {metrics.kritis}
                    </div>
                    <div className="text-[11px] text-slate-300">Kritis</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.05] px-2 py-2.5">
                    <div className="font-heading text-base font-semibold tabular-nums text-amber-300">
                      {metrics.waspada}
                    </div>
                    <div className="text-[11px] text-slate-300">Waspada</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.05] px-2 py-2.5">
                    <div className="font-heading text-base font-semibold tabular-nums text-emerald-300">
                      {metrics.aman}
                    </div>
                    <div className="text-[11px] text-slate-300">Aman</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.05] px-2 py-2.5">
                    <div className="font-heading text-base font-semibold tabular-nums text-blue-300">
                      {metrics.surplus}
                    </div>
                    <div className="text-[11px] text-slate-300">Surplus</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Deterministic Formulas for FEFO & MCDS */}
            <div className="flex flex-col gap-4 lg:col-span-6">
              <h3 className="font-heading text-2xl font-semibold leading-snug tracking-[-0.02em] text-ink">
                Skoring MCDS &amp; Audit Deterministik Tanpa Kotak Hitam
              </h3>
              <p className="text-sm font-normal leading-relaxed text-ink-muted sm:text-base">
                Sistem menghitung sisa hari pakai per batch, menilai kandidat donor lewat empat
                bobot transparan, dan mengunci stok hingga verifikasi token 6-digit selesai.
              </p>

              <div className="flex flex-col gap-3">
                <Card className="rounded-2xl border-slate-200/70 bg-mist shadow-none">
                  <CardContent className="p-4">
                    <div className="mb-1.5 text-xs font-semibold text-brand-700">
                      Rumus Kecukupan Stok (FEFO)
                    </div>
                    <pre className="overflow-x-auto font-mono text-xs text-ink">
                      {`DOI = (physical_qty - reserved_qty) / ADU\nstatus = DOI <= 7 ? "KRITIS" : "AMAN"`}
                    </pre>
                  </CardContent>
                </Card>

                <Card className="rounded-2xl border-slate-200/70 bg-mist shadow-none">
                  <CardContent className="p-4">
                    <div className="mb-1.5 text-xs font-semibold text-brand-700">
                      Skoring Prioritas Donor (MCDS) &amp; Penyangga
                    </div>
                    <pre className="overflow-x-auto font-mono text-xs text-ink">
                      {`Score = 0.35U + 0.30E + 0.20S + 0.15D\nmax_donor = avail - (14 * ADU)`}
                    </pre>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>

          {/* Accordion SOP & Penjelasan Teknis */}
          <Card id="dokumentasi-sop" className="scroll-mt-20 mt-12 rounded-[24px] border-slate-200/70 bg-mist/60 shadow-none">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Database className="size-5 text-brand-700" aria-hidden="true" />
                <CardTitle className="font-heading text-lg font-semibold text-ink">
                  Ringkasan Dokumentasi Kepatuhan &amp; Integrasi API
                </CardTitle>
              </div>
              <CardDescription className="text-ink-muted">
                Penjelasan teknis mekanisme blokir SOP, penguncian stok atomik, dan integrasi
                backend Laravel Sanctum.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="sop-gate">
                  <AccordionTrigger>
                    1. Bagaimana sistem mencegah transfer obat Narkotika/Psikotropika dan Cold Chain ilegal?
                  </AccordionTrigger>
                  <AccordionContent>
                    Mesin MCDS memeriksa atribut{' '}
                    <code className="font-mono text-xs">regulatory_class</code> dan{' '}
                    <code className="font-mono text-xs">is_redistributable</code> sebelum
                    menghitung skor. Item NPP otomatis masuk daftar terblokir SOP. Item{' '}
                    <code className="font-mono text-xs">cold_chain_2_8c</code> tetap bisa
                    diredistribusikan dengan penanda wajib Cool Box di manifest kurir.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="atomic-lock">
                  <AccordionTrigger>
                    2. Bagaimana pencegahan race condition saat dua Puskesmas meminta batch sama?
                  </AccordionTrigger>
                  <AccordionContent>
                    Pengajuan langsung memindahkan unit dari{' '}
                    <code className="font-mono text-xs">available_qty</code> ke{' '}
                    <code className="font-mono text-xs">reserved_qty</code>. Di backend PostgreSQL,
                    mutasi dibungkus <code className="font-mono text-xs">DB::transaction()</code>{' '}
                    dan <code className="font-mono text-xs">lockForUpdate()</code>.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="env-switch">
                  <AccordionTrigger>
                    3. Bagaimana cara beralih dari mode simulasi lokal ke API Laravel Sanctum?
                  </AccordionTrigger>
                  <AccordionContent>
                    Ubah <code className="font-mono text-xs">VITE_USE_MOCK=false</code> dan arahkan{' '}
                    <code className="font-mono text-xs">VITE_API_URL</code> pada berkas{' '}
                    <code className="font-mono text-xs">.env</code>. Seluruh layer halaman memanggil
                    kontrak seragam melalui{' '}
                    <code className="font-mono text-xs">serviceAdapter.js</code>.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Dark Navy Full Footer */}
      <footer className="bg-ink text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-8 md:flex-row md:items-center">
            <BrandMark subtitle="Tata Kelola Obat Publik" tone="dark" />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-300">
              <a href="#demo-akses" className="inline-flex min-h-[44px] items-center hover:text-lime">
                Akses Demo
              </a>
              <a href="#keunggulan" className="inline-flex min-h-[44px] items-center hover:text-lime">
                Keunggulan
              </a>
              <a href="#core-tech" className="inline-flex min-h-[44px] items-center hover:text-lime">
                Mesin SOP
              </a>
              <a href="#dokumentasi-sop" className="inline-flex min-h-[44px] items-center hover:text-lime">
                Dokumentasi
              </a>
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center font-medium text-lime hover:underline"
              >
                Masuk
              </Link>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
            <div>
              PALUNG-OS &middot; Web Application Competition TECHCOMFEST 2027 [DATA SIMULASI]
            </div>
            <div className="text-slate-300">
              Sub-Tema 1: Smart Governance &amp; Public Service (SDG 16)
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
