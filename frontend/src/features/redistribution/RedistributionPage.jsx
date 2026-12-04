import * as Progress from '@radix-ui/react-progress'
import * as Tabs from '@radix-ui/react-tabs'
import {
  ArrowUpDown,
  Ban,
  CheckCircle2,
  Key,
  Printer,
  Search,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Drawer, Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/StateView'
import {
  ColdChainBadge,
  NppBlockedBadge,
  StockStatusBadge,
  WorkflowStatusBadge,
} from '@/components/ui/StatusBadge'
import { getApotekerTheme } from '@/lib/apotekerTheme'
import { redistributionService } from '@/lib/serviceAdapter'
import { cn, formatDateTimeID } from '@/lib/utils'
import { useAuthStore } from '@/stores/useAuthStore'

const MEDIA_QUERY_MD = '(min-width: 768px)'

function subscribeMedia(callback) {
  if (typeof window === 'undefined') return () => { }
  const mql = window.matchMedia(MEDIA_QUERY_MD)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

function getIsDesktopSnapshot() {
  if (typeof window === 'undefined') return true
  return window.matchMedia(MEDIA_QUERY_MD).matches
}

function useIsDesktop() {
  return useSyncExternalStore(subscribeMedia, getIsDesktopSnapshot, () => true)
}

function abbreviateFacility(name = '') {
  return name.replace(/^Puskesmas\s+/i, '').trim().slice(0, 4).toUpperCase()
}

function abbreviateMedicine(name = '') {
  return name.split(/\s+/)[0].slice(0, 3).toUpperCase()
}

function ScoreCriterionBar({ label, weightLabel, score, progressClassName = 'bg-brand-700' }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-ink">
          {label} <span className="text-ink-muted">({weightLabel})</span>
        </span>
        <span className="font-mono font-semibold text-ink">{score}/100</span>
      </div>
      <Progress.Root
        value={score}
        max={100}
        className="h-2.5 w-full overflow-hidden rounded-full bg-mist"
      >
        <Progress.Indicator
          className={cn('size-full rounded-full transition-transform duration-200', progressClassName)}
          style={{ transform: `translateX(-${100 - score}%)` }}
        />
      </Progress.Root>
    </div>
  )
}

function FocusedBarCallout({ x, y, width, index, value, activeIndex, primaryHex = '#0F766E' }) {
  if (index !== activeIndex || x == null || y == null || width == null) {
    return null
  }
  const cx = x + width / 2
  const pillWidth = 64
  const pillHeight = 24
  const pillX = Math.max(4, cx - pillWidth / 2)
  const pillY = Math.max(2, y - pillHeight - 10)

  return (
    <g pointerEvents="none">
      <rect
        x={pillX}
        y={pillY}
        width={pillWidth}
        height={pillHeight}
        rx={12}
        fill={primaryHex}
      />
      <text
        x={pillX + pillWidth / 2}
        y={pillY + 15}
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={11}
        fontWeight={700}
        fontFamily="JetBrains Mono, monospace"
      >
        {value}
      </text>
      <circle
        cx={cx}
        cy={y}
        r={5}
        fill={primaryHex}
        stroke="#FFFFFF"
        strokeWidth={2.5}
      />
    </g>
  )
}

function ScoreChartTooltip({ active, payload, pillBg = 'bg-brand-50', pillText = 'text-brand-700' }) {
  if (!active || !payload?.length) return null
  const item = payload[0]?.payload
  if (!item) return null

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-card-hover">
      <div className="text-xs font-bold text-ink">{item.medicineName}</div>
      <div className="text-[11px] text-ink-muted">{item.donorName}</div>
      <div className="mt-2 flex items-center gap-3 font-mono text-[11px]">
        <span className={cn('rounded-full px-2 py-0.5 font-semibold', pillBg, pillText)}>
          Skor {item.finalScore}
        </span>
        <span className="text-ink-muted">
          Saran {item.recommendedQty} {item.unit}
        </span>
        <span className="text-ink-muted">{item.distanceKm} km</span>
      </div>
    </div>
  )
}

function CapacityChartTooltip({ active, payload, pillText = 'text-brand-700' }) {
  if (!active || !payload?.length) return null
  const item = payload[0]?.payload
  if (!item) return null

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-card-hover">
      <div className="text-xs font-bold text-ink">{item.medicineName}</div>
      <div className="text-[11px] text-ink-muted">{item.donorName}</div>
      <div className="mt-2 flex flex-col gap-1 font-mono text-[11px]">
        <div className="flex items-center justify-between gap-4">
          <span className={cn('font-semibold', pillText)}>Surplus Siap Donor</span>
          <span className="font-bold text-ink">
            {item.surplusQty} {item.unit}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-ink-muted">Buffer Wajib (14 Hr)</span>
          <span className="font-semibold text-ink">
            {item.bufferQty} {item.unit}
          </span>
        </div>
      </div>
    </div>
  )
}

export function RedistributionPage() {
  const user = useAuthStore((s) => s.user)
  const facility = useAuthStore((s) => s.facility)
  const theme = useMemo(() => getApotekerTheme(user), [user])
  const queryClient = useQueryClient()
  const isDesktop = useIsDesktop()
  const [searchParams, setSearchParams] = useSearchParams()

  const [activeTab, setActiveTab] = useState('recommendations')
  const [chartCategory, setChartCategory] = useState('all')
  const [focusedRecKey, setFocusedRecKey] = useState(null)
  const searchQuery = searchParams.get('q') ?? ''
  const [sortBy, setSortBy] = useState('score')

  const setSearchQuery = useCallback(
    (nextVal) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (nextVal) next.set('q', nextVal)
          else next.delete('q')
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const [selectedRec, setSelectedRec] = useState(null)
  const [requestQty, setRequestQty] = useState(0)

  const [respondTarget, setRespondTarget] = useState(null)
  const [respondMode, setRespondMode] = useState('approve')
  const [approvedQty, setApprovedQty] = useState(0)
  const [rejectionReason, setRejectionReason] = useState('')

  const [sbbkTarget, setSbbkTarget] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelReason, setCancelReason] = useState('')

  const recQuery = useQuery({
    queryKey: ['recommendations', user?.facility_id],
    queryFn: () => redistributionService.getRecommendations(user?.facility_id),
  })

  const requestsQuery = useQuery({
    queryKey: ['redistribution-requests', user?.facility_id],
    queryFn: () => redistributionService.getRequests(user?.facility_id),
  })

  const createRequestMutation = useMutation({
    mutationFn: ({ recommendation, qty }) =>
      redistributionService.createRequest({
        recommendation,
        requestedQty: qty,
        actor: user,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['recommendations'] })
      queryClient.invalidateQueries({ queryKey: ['redistribution-requests'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-batches'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-map'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      toast.success(
        `Pengajuan ${created.request_code} terkirim. Stok donor dikunci (Reserved).`,
      )
      setSelectedRec(null)
    },
    onError: (err) => {
      toast.error(err.message || 'Gagal mengajukan permintaan redistribusi.')
    },
  })

  const respondMutation = useMutation({
    mutationFn: (payload) => redistributionService.respondRequest(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['redistribution-requests'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-batches'] })
      queryClient.invalidateQueries({ queryKey: ['courier-deliveries'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-map'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      toast.success(
        respondMode === 'approve'
          ? 'Permintaan disetujui dan tugas kurir telah dibuat.'
          : 'Permintaan ditolak. Reservasi stok dilepas kembali.',
      )
      setRespondTarget(null)
      setRejectionReason('')
    },
    onError: (err) => {
      toast.error(err.message || 'Gagal memproses respon permintaan.')
    },
  })

  const cancelMutation = useMutation({
    mutationFn: ({ requestId, reason }) =>
      redistributionService.cancelRequest({ requestId, reason, actor: user }),
    onSuccess: (cancelled) => {
      queryClient.invalidateQueries({ queryKey: ['redistribution-requests'] })
      queryClient.invalidateQueries({ queryKey: ['recommendations'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-batches'] })
      queryClient.invalidateQueries({ queryKey: ['courier-deliveries'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-map'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] })
      toast.success(
        `Pengajuan ${cancelled.request_code} dibatalkan. Stok batch donor telah dilepas kembali.`,
      )
      setCancelTarget(null)
      setCancelReason('')
    },
    onError: (err) => {
      toast.error(err.message || 'Gagal membatalkan pengajuan redistribusi.')
    },
  })

  const recommendations = useMemo(
    () => recQuery.data?.recommendations ?? [],
    [recQuery.data],
  )
  const blockedItems = useMemo(
    () => recQuery.data?.blockedItems ?? [],
    [recQuery.data],
  )
  const allRequests = useMemo(() => requestsQuery.data ?? [], [requestsQuery.data])

  const incomingRequests = useMemo(
    () => allRequests.filter((r) => r.donor_facility_id === user?.facility_id),
    [allRequests, user?.facility_id],
  )
  const outgoingRequests = useMemo(
    () => allRequests.filter((r) => r.receiver_facility_id === user?.facility_id),
    [allRequests, user?.facility_id],
  )

  const scoreChartData = useMemo(() => {
    const filtered = recommendations.filter((rec) => {
      if (chartCategory === 'critical') return rec.receiverDoi <= 7
      if (chartCategory === 'cold_chain') return rec.requiresColdChain
      return true
    })
    return filtered.slice(0, 7).map((rec) => ({
      key: rec.key,
      shortLabel: `${abbreviateMedicine(rec.medicine.generic_name)} · ${abbreviateFacility(rec.donorFacility.name)}`,
      medicineName: `${rec.medicine.generic_name} ${rec.medicine.strength}`,
      donorName: rec.donorFacility.name,
      finalScore: rec.finalScore,
      recommendedQty: rec.recommendedQty,
      unit: rec.medicine.unit,
      distanceKm: rec.distanceKm,
      rec,
    }))
  }, [recommendations, chartCategory])

  const capacityChartData = useMemo(
    () =>
      recommendations.slice(0, 6).map((rec) => ({
        key: rec.key,
        shortLabel: `${abbreviateMedicine(rec.medicine.generic_name)} · ${abbreviateFacility(rec.donorFacility.name)}`,
        medicineName: `${rec.medicine.generic_name} ${rec.medicine.strength}`,
        donorName: rec.donorFacility.name,
        bufferQty: Math.round(14 * (rec.donorBatch.average_daily_usage || 0)),
        surplusQty: rec.maxDonatableQty,
        unit: rec.medicine.unit,
      })),
    [recommendations],
  )

  const normalizedSearch = searchQuery.trim().toLowerCase()

  const filteredRecommendations = useMemo(() => {
    const list = recommendations.filter((rec) => {
      if (!normalizedSearch) return true
      const hay = [
        rec.medicine.generic_name,
        rec.medicine.strength,
        rec.donorFacility.name,
        rec.donorBatch.batch_number,
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(normalizedSearch)
    })

    const sorted = [...list]
    if (sortBy === 'distance') {
      sorted.sort((a, b) => a.distanceKm - b.distanceKm)
    } else if (sortBy === 'doi') {
      sorted.sort((a, b) => a.receiverDoi - b.receiverDoi)
    } else {
      sorted.sort((a, b) => b.finalScore - a.finalScore)
    }
    return sorted
  }, [recommendations, normalizedSearch, sortBy])

  const filteredIncoming = useMemo(() => {
    if (!normalizedSearch) return incomingRequests
    return incomingRequests.filter((req) =>
      [
        req.request_code,
        req.medicine?.generic_name,
        req.receiver?.name,
        req.batch?.batch_number,
      ]
        .join(' ')
        .toLowerCase()
        .includes(normalizedSearch),
    )
  }, [incomingRequests, normalizedSearch])

  const filteredOutgoing = useMemo(() => {
    if (!normalizedSearch) return outgoingRequests
    return outgoingRequests.filter((req) =>
      [
        req.request_code,
        req.medicine?.generic_name,
        req.donor?.name,
        req.delivery?.handover_token,
      ]
        .join(' ')
        .toLowerCase()
        .includes(normalizedSearch),
    )
  }, [outgoingRequests, normalizedSearch])

  const activeChartKey =
    scoreChartData.find((d) => d.key === focusedRecKey)?.key ??
    scoreChartData[0]?.key ??
    null
  const activeIndex = scoreChartData.findIndex((d) => d.key === activeChartKey)

  function openRecommendationDrawer(rec) {
    setSelectedRec(rec)
    setRequestQty(rec.recommendedQty)
  }

  function openRespondModal(req, mode) {
    setRespondTarget(req)
    setRespondMode(mode)
    setApprovedQty(req.requested_qty)
    setRejectionReason('')
  }

  if (recQuery.isLoading || requestsQuery.isLoading) {
    return <TableSkeleton label="Menghitung skor rekomendasi redistribusi MCDS..." />
  }

  if (recQuery.isError || requestsQuery.isError) {
    return (
      <ErrorState
        title="Gagal memuat mesin redistribusi"
        onRetry={() => {
          recQuery.refetch()
          requestsQuery.refetch()
        }}
      />
    )
  }

  const topRec = recommendations[0] ?? null
  const pendingIncoming = incomingRequests.filter((r) => r.status === 'requested').length
  const activeTokenCount = outgoingRequests.filter((r) =>
    ['approved', 'in_transit'].includes(r.status),
  ).length

  return (
    <div className="flex flex-col gap-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">
            Smart Redistribution Engine
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {facility?.name} &middot; Algoritma MCDS deterministik dengan perlindungan stok penyangga
            14 hari dan gerbang kepatuhan SOP.
          </p>
        </div>
        <span
          className={cn(
            'inline-flex items-center rounded-full border px-3.5 py-1.5 font-mono text-xs font-semibold shadow-card',
            theme.pillBg,
            theme.pillBorder,
            theme.pillText,
          )}
        >
          BUFFER DONOR &ge; 14 HARI
        </span>
      </div>

      {/* Row 1: 4 LimeCare KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          className={cn(
            'flex flex-col justify-between rounded-3xl border p-5',
            theme.featuredCard,
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-semibold text-[#0F172A]">Kandidat Donor</span>
          </div>
          <div className="my-2 font-heading text-3xl font-bold tabular-nums tracking-tight text-[#0F172A]">
            {recommendations.length}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#0F172A]/85">
            <span className="rounded-full bg-[#0F172A] px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
              {topRec ? `Top ${topRec.finalScore}` : 'Kosong'}
            </span>
            <span className="truncate font-medium">
              {topRec ? topRec.donorFacility.name : 'Tidak ada defisit'}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-slate-200/70 bg-white p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-medium text-slate-600">Permintaan Masuk</span>
          </div>
          <div className="my-2 font-heading text-3xl font-bold tabular-nums tracking-tight text-[#0F172A]">
            {incomingRequests.length}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold',
                pendingIncoming > 0
                  ? 'bg-amber-50 text-status-warning'
                  : 'bg-slate-100 text-slate-700',
              )}
            >
              {pendingIncoming > 0 ? `${pendingIncoming} Menunggu` : 'Terkendali'}
            </span>
            <span className="truncate">Dari Puskesmas sekitar</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-slate-200/70 bg-white p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-medium text-slate-600">Pengajuan &amp; Token</span>
          </div>
          <div className="my-2 font-heading text-3xl font-bold tabular-nums tracking-tight text-[#0F172A]">
            {outgoingRequests.length}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="rounded-full bg-[#0F172A] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
              {activeTokenCount > 0 ? `${activeTokenCount} Token` : 'Pantau'}
            </span>
            <span className="truncate">Token serah terima 6-digit</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-slate-200/70 bg-white p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-medium text-slate-600">Blokir Regulasi NPP</span>
          </div>
          <div className="my-2 font-heading text-3xl font-bold tabular-nums tracking-tight text-[#0F172A]">
            {blockedItems.length}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-status-critical">
              Blokir SIPNAP
            </span>
            <span className="truncate">Narkotika/Psikotropika</span>
          </div>
        </div>
      </div>

      {/* Compact NPP Guardrail Strip */}
      {blockedItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200/80 bg-red-50/70 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <Ban className="size-4 shrink-0 text-red-700" aria-hidden="true" />
            <span className="font-semibold text-red-900">
              Guardrail SOP Regulasi NPP Aktif:
            </span>
            <span className="text-red-800">
              {blockedItems.length} item dikecualikan dari redistribusi lintas-puskesmas.
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {blockedItems.map((b) => (
              <div
                key={b.medicine.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-ink"
              >
                <NppBlockedBadge />
                <span>{b.medicine.generic_name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Row 2: Dual Recharts Analytical Bento */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left Chart (7 Cols): Capsule Bar Chart + Floating Score Callout */}
        <Card className="min-w-0 rounded-3xl border-slate-200/80 shadow-card xl:col-span-7">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="font-heading text-lg font-bold tracking-tight text-ink">
                Analisis Skor Kandidat Donor (MCDS)
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs text-ink-muted">
                Klik batang untuk menyorot kandidat pada tabel &amp; rincian skor
              </CardDescription>
            </div>
            <label htmlFor="mcds-chart-filter" className="sr-only">
              Filter kategori grafik MCDS
            </label>
            <select
              id="mcds-chart-filter"
              value={chartCategory}
              onChange={(e) => setChartCategory(e.target.value)}
              className={cn(
                'min-h-[44px] rounded-full border border-slate-200 bg-mist px-4 py-2 text-xs font-semibold text-ink',
                theme.inputFocus,
              )}
            >
              <option value="all">Semua Kandidat</option>
              <option value="critical">Prioritas Kritis (DOI &le; 7 hr)</option>
              <option value="cold_chain">Cold Chain 2-8C</option>
            </select>
          </CardHeader>
          <CardContent>
            {scoreChartData.length === 0 ? (
              <div className="flex h-[260px] items-center justify-center rounded-2xl bg-mist/60 px-4 text-center text-xs text-ink-muted">
                Tidak ada kandidat donor pada filter kategori ini.
              </div>
            ) : (
              <div className="h-[270px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={scoreChartData}
                    margin={{ top: 42, right: 12, left: -14, bottom: 4 }}
                    barCategoryGap="22%"
                  >
                    <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="shortLabel"
                      interval={0}
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: '#64748B',
                        fontSize: 11,
                        fontFamily: 'Urbanist, system-ui, sans-serif',
                      }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      ticks={[0, 25, 50, 75, 100]}
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: '#64748B',
                        fontSize: 11,
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    />
                    <Tooltip
                      content={<ScoreChartTooltip pillBg={theme.pillBg} pillText={theme.pillText} />}
                      cursor={{
                        fill: theme.isSurplus
                          ? 'rgba(2, 132, 199, 0.08)'
                          : 'rgba(15, 118, 110, 0.06)',
                        radius: 14,
                      }}
                    />
                    <Bar
                      dataKey="finalScore"
                      isAnimationActive={false}
                      radius={[16, 16, 16, 16]}
                      maxBarSize={44}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const clickedKey = entry?.payload?.key ?? entry?.key
                        if (clickedKey) setFocusedRecKey(clickedKey)
                      }}
                    >
                      {scoreChartData.map((entry) => (
                        <Cell
                          key={entry.key}
                          fill={entry.key === activeChartKey ? theme.primaryHex : '#CBD5E1'}
                        />
                      ))}
                      <LabelList
                        dataKey="finalScore"
                        position="top"
                        content={(props) => (
                          <FocusedBarCallout
                            {...props}
                            activeIndex={activeIndex}
                            primaryHex={theme.primaryHex}
                          />
                        )}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Chart (5 Cols): Separated Two-Part Pill Stacked Bar Chart */}
        <Card className="min-w-0 rounded-3xl border-slate-200/80 shadow-card xl:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-lg font-bold tracking-tight text-ink">
              Kapasitas Surplus vs Buffer
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs text-ink-muted">
              Stok aman wajib 14 hari dibandingkan kuota siap donor
            </CardDescription>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs font-semibold text-ink">Proporsi Unit Stok</span>
              <div className="flex items-center gap-3 text-[11px] font-medium text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={cn('size-2.5 rounded-full', theme.progressFill)}
                    aria-hidden="true"
                  />
                  Surplus Donor
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-slate-500" aria-hidden="true" />
                  Buffer 14 Hr
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {capacityChartData.length === 0 ? (
              <div className="flex h-[240px] items-center justify-center rounded-2xl bg-mist/60 px-4 text-center text-xs text-ink-muted">
                Belum ada data kapasitas batch surplus untuk ditampilkan.
              </div>
            ) : (
              <div className="h-[245px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={capacityChartData}
                    margin={{ top: 12, right: 8, left: -12, bottom: 4 }}
                    barCategoryGap="24%"
                  >
                    <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="shortLabel"
                      interval={0}
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: '#64748B',
                        fontSize: 11,
                        fontFamily: 'Urbanist, system-ui, sans-serif',
                      }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: '#64748B',
                        fontSize: 11,
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    />
                    <Tooltip
                      content={<CapacityChartTooltip pillText={theme.pillText} />}
                      cursor={{ fill: 'rgba(100, 116, 139, 0.06)', radius: 10 }}
                    />
                    <Bar
                      dataKey="bufferQty"
                      stackId="cap"
                      isAnimationActive={false}
                      fill="#64748B"
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      radius={[10, 10, 10, 10]}
                      maxBarSize={34}
                    />
                    <Bar
                      dataKey="surplusQty"
                      stackId="cap"
                      isAnimationActive={false}
                      fill={theme.primaryHex}
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      radius={[10, 10, 10, 10]}
                      maxBarSize={34}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Unified Bottom LimeCare Card */}
      <Card className="overflow-hidden rounded-3xl border-slate-200/70 shadow-none">
        <Tabs.Root value={activeTab} onValueChange={setActiveTab}>
          <div className="flex flex-col gap-3 border-b border-slate-100 p-5 xl:flex-row xl:items-center xl:justify-between">
            <Tabs.List
              aria-label="Alur redistribusi obat"
              className="grid w-full grid-cols-1 gap-1 rounded-2xl bg-[#F9FAFB] p-1 sm:inline-flex sm:w-auto sm:flex-nowrap sm:items-center sm:rounded-full"
            >
              <Tabs.Trigger
                value="recommendations"
                className="min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors data-[state=active]:bg-[#0F172A] data-[state=active]:text-white"
              >
                Rekomendasi Donor ({recommendations.length})
              </Tabs.Trigger>
              <Tabs.Trigger
                value="incoming"
                className="min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors data-[state=active]:bg-[#0F172A] data-[state=active]:text-white"
              >
                Permintaan Masuk ({incomingRequests.length})
              </Tabs.Trigger>
              <Tabs.Trigger
                value="outgoing"
                className="min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors data-[state=active]:bg-[#0F172A] data-[state=active]:text-white"
              >
                Pengajuan &amp; Token ({outgoingRequests.length})
              </Tabs.Trigger>
            </Tabs.List>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:w-52">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari obat, puskesmas, batch..."
                  aria-label="Cari daftar redistribusi"
                  className={cn(
                    'min-h-[44px] w-full rounded-full border border-slate-200 bg-mist/60 pl-10 pr-4 text-xs text-ink placeholder:text-ink-muted focus:bg-white sm:text-sm',
                    theme.inputFocus,
                  )}
                />
              </div>
              {activeTab === 'recommendations' && (
                <div className="relative">
                  <ArrowUpDown
                    className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Urutkan rekomendasi donor"
                    className={cn(
                      'min-h-[44px] w-full rounded-full border border-slate-200 bg-white pl-9 pr-4 text-xs font-semibold text-ink sm:w-auto sm:text-sm',
                      theme.inputFocus,
                    )}
                  >
                    <option value="score">Urutkan: Skor Tertinggi</option>
                    <option value="distance">Urutkan: Jarak Terdekat</option>
                    <option value="doi">Urutkan: DOI Terkritis</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Tab 1: Rekomendasi Donor */}
          <Tabs.Content value="recommendations" className="data-[state=active]:animate-tab-enter focus:outline-none">
            {filteredRecommendations.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="Tidak ada rekomendasi donor yang sesuai"
                  description={
                    normalizedSearch
                      ? `Tidak ditemukan kandidat untuk kata kunci "${searchQuery}".`
                      : 'Seluruh item obat non-NPP memiliki DOI > 14 hari atau belum terdapat surplus donor.'
                  }
                />
              </div>
            ) : isDesktop ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-mist/70 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <th className="px-5 py-3.5">Obat &amp; Batch</th>
                      <th className="px-4 py-3.5">Puskesmas Donor</th>
                      <th className="px-4 py-3.5">DOI / Kedaluwarsa</th>
                      <th className="px-4 py-3.5">Kuota Saran</th>
                      <th className="px-4 py-3.5">Skor MCDS</th>
                      <th className="px-5 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecommendations.map((rec) => {
                      const isChartFocused = rec.key === activeChartKey
                      return (
                        <tr
                          key={rec.key}
                          className={cn(
                            'transition-colors hover:bg-mist/60',
                            isChartFocused && 'bg-brand-50/40',
                          )}
                        >
                          <td className="px-5 py-4 align-middle">
                            <div className="flex flex-col gap-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-heading font-bold text-ink">
                                  {rec.medicine.generic_name} {rec.medicine.strength}
                                </span>
                                {rec.requiresColdChain && <ColdChainBadge />}
                              </div>
                              <span className="font-mono text-xs text-ink-muted">
                                Batch {rec.donorBatch.batch_number}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <div className="font-semibold text-ink">{rec.donorFacility.name}</div>
                            <div className="text-xs text-ink-muted">
                              {rec.distanceKm} km &middot; estimasi {rec.estimatedMinutes} menit
                            </div>
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <div className="flex flex-col items-start gap-1">
                              <StockStatusBadge
                                status={rec.receiverDoi <= 7 ? 'kritis' : 'waspada'}
                                suffix={`DOI ${rec.receiverDoi} hr`}
                              />
                              <span className="font-mono text-xs text-ink-muted">
                                Exp {rec.expiryDaysLeft} hari lagi
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-4 align-middle font-mono">
                            <div className="font-bold text-ink">
                              {rec.recommendedQty} {rec.medicine.unit}
                            </div>
                            <div className="text-[11px] text-ink-muted">
                              Maks. aman {rec.maxDonatableQty}
                            </div>
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full border px-3 py-1 font-mono text-xs font-bold tabular-nums',
                                isChartFocused
                                  ? 'border-lime-border bg-lime text-ink'
                                  : cn(theme.pillBg, theme.pillBorder, theme.pillText),
                              )}
                            >
                              {rec.finalScore}/100
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right align-middle">
                            <Button
                              size="sm"
                              onClick={() => openRecommendationDrawer(rec)}
                              className={cn(
                                'min-h-[44px] rounded-full px-4 font-semibold',
                                theme.solidBtn,
                              )}
                            >
                              <SlidersHorizontal
                                data-icon="inline-start"
                                aria-hidden="true"
                              />
                              <span>Tinjau Skor &amp; Ajukan</span>
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex flex-col gap-3 p-4">
                {filteredRecommendations.map((rec) => (
                  <article
                    key={rec.key}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-heading text-base font-bold text-ink">
                          {rec.medicine.generic_name} {rec.medicine.strength}
                        </div>
                        <div className="text-xs text-ink-muted">{rec.donorFacility.name}</div>
                      </div>
                      <span className="inline-flex shrink-0 items-center rounded-full border border-lime-border bg-lime px-2.5 py-1 font-mono text-xs font-bold text-ink">
                        {rec.finalScore}/100
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StockStatusBadge
                        status={rec.receiverDoi <= 7 ? 'kritis' : 'waspada'}
                        suffix={`DOI ${rec.receiverDoi} hr`}
                      />
                      {rec.requiresColdChain && <ColdChainBadge />}
                      <span className="font-mono text-xs text-ink-muted">
                        {rec.distanceKm} km &middot; {rec.expiryDaysLeft} hr exp
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                      <div className="font-mono text-xs">
                        <span className="text-ink-muted">Saran: </span>
                        <strong className="text-ink">
                          {rec.recommendedQty} {rec.medicine.unit}
                        </strong>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => openRecommendationDrawer(rec)}
                        className={cn(
                          'min-h-[44px] rounded-full px-4 font-semibold',
                          theme.solidBtn,
                        )}
                      >
                        <SlidersHorizontal
                          data-icon="inline-start"
                          aria-hidden="true"
                        />
                        <span>Tinjau Skor &amp; Ajukan</span>
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </Tabs.Content>

          {/* Tab 2: Permintaan Masuk (Donor) */}
          <Tabs.Content value="incoming" className="p-5 data-[state=active]:animate-tab-enter focus:outline-none">
            {filteredIncoming.length === 0 ? (
              <EmptyState
                title="Belum ada permintaan masuk"
                description="Tidak ada Puskesmas lain yang mengajukan transfer stok ke fasilitas Anda saat ini."
              />
            ) : (
              <div className="flex flex-col gap-3">
                {filteredIncoming.map((req) => (
                  <article
                    key={req.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold',
                            theme.pillBg,
                            theme.pillBorder,
                            theme.pillText,
                          )}
                        >
                          {req.request_code}
                        </span>
                        <WorkflowStatusBadge status={req.status} />
                        {req.medicine?.storage_condition === 'cold_chain_2_8c' && (
                          <ColdChainBadge />
                        )}
                      </div>
                      <h3 className="font-heading text-base font-bold text-ink">
                        {req.receiver?.name} meminta {req.requested_qty} {req.medicine?.unit}{' '}
                        {req.medicine?.generic_name}
                      </h3>
                      <p className="text-xs text-ink-muted">
                        Batch <span className="font-mono">{req.batch?.batch_number}</span>{' '}
                        &middot; Skor MCDS{' '}
                        <strong className="font-mono text-ink">{req.mcds_score}</strong> &middot;{' '}
                        {formatDateTimeID(req.created_at)}
                      </p>
                      {req.rejection_reason && (
                        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-status-critical">
                          Alasan penolakan: {req.rejection_reason}
                        </p>
                      )}
                      {req.cancellation_reason && (
                        <p className="rounded-xl border border-slate-200 bg-mist px-3 py-2 text-xs text-ink-muted">
                          Alasan pembatalan: {req.cancellation_reason}
                        </p>
                      )}
                    </div>

                    {req.status === 'requested' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="dangerOutline"
                          className="min-h-[44px] rounded-full px-4"
                          onClick={() => openRespondModal(req, 'reject')}
                        >
                          <XCircle data-icon="inline-start" aria-hidden="true" />
                          <span>Tolak</span>
                        </Button>
                        <Button
                          size="sm"
                          className={cn(
                            'min-h-[44px] rounded-full px-4 font-semibold',
                            theme.solidBtn,
                          )}
                          onClick={() => openRespondModal(req, 'approve')}
                        >
                          <CheckCircle2
                            data-icon="inline-start"
                            aria-hidden="true"
                          />
                          <span>Setujui &amp; Tugaskan Kurir</span>
                        </Button>
                      </div>
                    ) : (
                      <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
                        <div className="font-mono text-xs text-ink-muted">
                          Disetujui:{' '}
                          <strong className="text-ink">
                            {req.approved_qty ?? 0} {req.medicine?.unit}
                          </strong>
                        </div>
                        {['approved', 'in_transit', 'completed'].includes(req.status) && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setSbbkTarget(req)}
                            className={cn(
                              'min-h-[44px] w-full rounded-full border-slate-200 bg-white px-4 text-xs font-semibold text-ink sm:w-auto',
                              theme.outlineHover,
                            )}
                          >
                            <Printer data-icon="inline-start" aria-hidden="true" />
                            <span>Cetak SBBK</span>
                          </Button>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </Tabs.Content>

          {/* Tab 3: Pengajuan & Token 6-Digit */}
          <Tabs.Content value="outgoing" className="p-5 data-[state=active]:animate-tab-enter focus:outline-none">
            {filteredOutgoing.length === 0 ? (
              <EmptyState
                title="Belum ada pengajuan aktif"
                description="Ajukan permintaan dari tab Rekomendasi Donor untuk memulai transfer antar-fasilitas."
              />
            ) : (
              <div className="flex flex-col gap-3">
                {filteredOutgoing.map((req) => (
                  <article
                    key={req.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold',
                            theme.pillBg,
                            theme.pillBorder,
                            theme.pillText,
                          )}
                        >
                          {req.request_code}
                        </span>
                        <WorkflowStatusBadge status={req.status} />
                      </div>
                      <h3 className="font-heading text-base font-bold text-ink">
                        {req.medicine?.generic_name} {req.medicine?.strength} &middot;{' '}
                        {req.approved_qty || req.requested_qty} {req.medicine?.unit}
                      </h3>
                      <p className="text-xs text-ink-muted">
                        Donor: {req.donor?.name} &middot; Batch{' '}
                        <span className="font-mono">{req.batch?.batch_number}</span> &middot;{' '}
                        {formatDateTimeID(req.created_at)}
                      </p>
                      {req.rejection_reason && (
                        <p className="text-xs font-medium text-red-700">
                          Alasan penolakan: {req.rejection_reason}
                        </p>
                      )}
                      {req.cancellation_reason && (
                        <p className="text-xs font-medium text-ink-muted">
                          Alasan pembatalan: {req.cancellation_reason}
                        </p>
                      )}
                    </div>

                    <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:items-end">
                      {req.delivery && ['approved', 'in_transit'].includes(req.status) && (
                        <div
                          className={cn(
                            'rounded-2xl border px-4 py-2.5 text-right',
                            theme.pillBg,
                            theme.pillBorder,
                          )}
                        >
                          <div
                            className={cn(
                              'flex items-center justify-end gap-1.5 text-[11px] font-semibold',
                              theme.pillText,
                            )}
                          >
                            <Key className="size-3.5" aria-hidden="true" />
                            <span>Token Serah Terima Kurir</span>
                          </div>
                          <div className="mt-0.5 font-mono text-lg font-bold tracking-widest text-ink">
                            {req.delivery.handover_token}
                          </div>
                        </div>
                      )}

                      {(['approved', 'in_transit', 'completed'].includes(req.status) ||
                        (req.receiver_facility_id === user?.facility_id &&
                          ['requested', 'approved'].includes(req.status))) && (
                        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
                          {['approved', 'in_transit', 'completed'].includes(req.status) && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setSbbkTarget(req)}
                              className={cn(
                                'min-h-[44px] flex-1 rounded-full border-slate-200 bg-white px-4 text-xs font-semibold text-ink sm:flex-initial',
                                theme.outlineHover,
                              )}
                            >
                              <Printer data-icon="inline-start" aria-hidden="true" />
                              <span>Cetak SBBK</span>
                            </Button>
                          )}

                          {req.receiver_facility_id === user?.facility_id &&
                            ['requested', 'approved'].includes(req.status) && (
                              <Button
                                type="button"
                                size="sm"
                                variant="dangerOutline"
                                onClick={() => {
                                  setCancelReason('')
                                  setCancelTarget(req)
                                }}
                                className="min-h-[44px] flex-1 rounded-full px-4 text-xs font-semibold sm:flex-initial"
                              >
                                <Ban data-icon="inline-start" aria-hidden="true" />
                                <span>Batalkan</span>
                              </Button>
                            )}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </Tabs.Content>
        </Tabs.Root>
      </Card>

      {/* Score Breakdown Drawer */}
      <Drawer
        open={Boolean(selectedRec)}
        onOpenChange={(open) => {
          if (!open) setSelectedRec(null)
        }}
        title={
          selectedRec ? `Rincian Skor MCDS: ${selectedRec.donorFacility.name}` : ''
        }
        description={
          selectedRec
            ? `${selectedRec.medicine.generic_name} ${selectedRec.medicine.strength} (Batch ${selectedRec.donorBatch.batch_number})`
            : ''
        }
      >
        {selectedRec && (
          <div className="flex flex-col gap-5">
            <div
              className={cn(
                'flex items-center justify-between rounded-2xl border p-4',
                theme.pillBg,
                theme.pillBorder,
              )}
            >
              <div>
                <div className={cn('text-xs font-bold', theme.pillText)}>Skor Kecocokan Akhir</div>
                <div className="text-xs text-ink-muted">Kalkulasi deterministik 4 kriteria</div>
              </div>
              <div className="font-mono text-2xl font-extrabold text-ink">
                {selectedRec.finalScore}/100
              </div>
            </div>

            <div className="flex flex-col gap-3.5">
              <ScoreCriterionBar
                label="Urgensi Penerima"
                weightLabel="Bobot 35%"
                score={selectedRec.scoreBreakdown.urgency}
                progressClassName={theme.progressFill}
              />
              <ScoreCriterionBar
                label="Risiko Kedaluwarsa Donor"
                weightLabel="Bobot 30%"
                score={selectedRec.scoreBreakdown.expiry_risk}
                progressClassName={theme.progressFill}
              />
              <ScoreCriterionBar
                label="Kapasitas Surplus Donor"
                weightLabel="Bobot 20%"
                score={selectedRec.scoreBreakdown.surplus_capacity}
                progressClassName={theme.progressFill}
              />
              <ScoreCriterionBar
                label="Efisiensi Jarak Geografis"
                weightLabel="Bobot 15%"
                score={selectedRec.scoreBreakdown.distance_efficiency}
                progressClassName={theme.progressFill}
              />
            </div>

            <div className="rounded-2xl bg-mist p-3.5 text-sm leading-relaxed text-ink">
              {selectedRec.justificationText}
            </div>

            <Accordion
              type="single"
              collapsible
              className="rounded-2xl border border-slate-200/80 px-3.5"
            >
              <AccordionItem value="formula" className="border-b-0">
                <AccordionTrigger className="text-xs font-semibold text-ink">
                  Lihat Parameter &amp; Rumus MCDS
                </AccordionTrigger>
                <AccordionContent className="flex flex-col gap-2 text-xs text-ink-muted">
                  <div className="font-mono text-[11px] text-ink">
                    Skor = 0.35(Urgensi) + 0.30(Kedaluwarsa) + 0.20(Surplus) + 0.15(Jarak)
                  </div>
                  <p>
                    Buffer stok donor dipertahankan minimal 14 hari pemakaian harian sebelum jumlah
                    saran dihitung.
                  </p>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <div className="flex flex-col gap-2 border-t border-slate-100 pt-4">
              <label
                htmlFor="req-qty-input"
                className="block text-sm font-medium text-ink"
              >
                Jumlah Pengajuan ({selectedRec.medicine.unit})
              </label>
              <input
                id="req-qty-input"
                type="number"
                min={1}
                max={selectedRec.maxDonatableQty}
                value={requestQty}
                onChange={(e) => setRequestQty(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-ink focus:border-ink"
              />
              <p className="text-xs text-ink-muted">
                Maksimal aman didonorkan (menjaga buffer 14 hari donor):{' '}
                <strong className="font-mono text-ink">
                  {selectedRec.maxDonatableQty} {selectedRec.medicine.unit}
                </strong>
              </p>
            </div>

            <Button
              className={cn('min-h-[48px] w-full rounded-full font-semibold', theme.solidBtn)}
              disabled={
                createRequestMutation.isPending ||
                requestQty <= 0 ||
                requestQty > selectedRec.maxDonatableQty
              }
              onClick={() =>
                createRequestMutation.mutate({
                  recommendation: selectedRec,
                  qty: requestQty,
                })
              }
            >
              {createRequestMutation.isPending
                ? 'Mengunci Stok Donor...'
                : `Ajukan Permintaan (${requestQty} ${selectedRec.medicine.unit})`}
            </Button>
          </div>
        )}
      </Drawer>

      {/* Modal Persetujuan / Penolakan Donor */}
      <Modal
        open={Boolean(respondTarget)}
        onOpenChange={(open) => {
          if (!open) setRespondTarget(null)
        }}
        title={
          respondMode === 'approve'
            ? 'Setujui Permintaan Redistribusi'
            : 'Tolak Permintaan Redistribusi'
        }
        description={
          respondTarget
            ? `${respondTarget.request_code} dari ${respondTarget.receiver?.name}`
            : ''
        }
      >
        {respondTarget && (
          <div className="flex flex-col gap-4">
            {respondMode === 'approve' ? (
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="approve-qty-input"
                  className="block text-sm font-medium text-ink"
                >
                  Jumlah Disetujui (maksimal {respondTarget.requested_qty}{' '}
                  {respondTarget.medicine?.unit})
                </label>
                <input
                  id="approve-qty-input"
                  type="number"
                  min={1}
                  max={respondTarget.requested_qty}
                  value={approvedQty}
                  onChange={(e) => setApprovedQty(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-ink focus:border-ink"
                />
                <p className="text-xs text-ink-muted">
                  Jika menyetujui sebagian, selisih stok terkunci akan langsung dikembalikan ke
                  status tersedia.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="reject-reason-input"
                  className="block text-sm font-medium text-ink"
                >
                  Alasan Penolakan Wajib
                </label>
                <textarea
                  id="reject-reason-input"
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Contoh: Terjadi lonjakan kasus ISPA mendadak di kecamatan kami."
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-ink placeholder:text-ink-muted focus:border-ink"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button
                variant="outline"
                onClick={() => setRespondTarget(null)}
                className="min-h-[44px] rounded-full border-slate-300 px-4 text-ink hover:bg-mist"
              >
                Batal
              </Button>
              {respondMode === 'approve' ? (
                <Button
                  className={cn(
                    'min-h-[44px] rounded-full px-5 font-semibold',
                    theme.solidBtn,
                  )}
                  disabled={
                    respondMutation.isPending ||
                    approvedQty <= 0 ||
                    approvedQty > respondTarget.requested_qty
                  }
                  onClick={() =>
                    respondMutation.mutate({
                      requestId: respondTarget.id,
                      decision: 'approve',
                      approvedQty,
                      actor: user,
                    })
                  }
                >
                  Setujui &amp; Buat Tugas Kurir
                </Button>
              ) : (
                <Button
                  variant="danger"
                  className="min-h-[44px] rounded-full px-5"
                  disabled={
                    respondMutation.isPending || rejectionReason.trim().length < 5
                  }
                  onClick={() =>
                    respondMutation.mutate({
                      requestId: respondTarget.id,
                      decision: 'reject',
                      rejectionReason,
                      actor: user,
                    })
                  }
                >
                  Tolak Permintaan
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Pratinjau & Cetak Surat Bukti Barang Keluar (SBBK) */}
      <Modal
        open={Boolean(sbbkTarget)}
        onOpenChange={(open) => {
          if (!open) setSbbkTarget(null)
        }}
        title="Surat Bukti Barang Keluar (SBBK)"
        description={
          sbbkTarget
            ? `Dokumen serah terima resmi ${sbbkTarget.request_code} antar-Puskesmas.`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {sbbkTarget && (
          <div className="flex flex-col gap-4">
            <div className="sbbk-print-sheet flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              {/* Kop Surat Bukti */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
                <div>
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    PALUNG-OS &middot; DINAS KESEHATAN KOTA SEMARANG
                  </div>
                  <h3 className="mt-0.5 font-heading text-base font-bold text-ink sm:text-lg">
                    SURAT BUKTI BARANG KELUAR (SBBK)
                  </h3>
                  <div className="mt-1 font-mono text-xs text-ink-muted">
                    No. Referensi: <strong className="text-ink">{sbbkTarget.request_code}</strong>{' '}
                    &middot; Terbit {formatDateTimeID(sbbkTarget.updated_at || sbbkTarget.created_at)}
                  </div>
                </div>
                <WorkflowStatusBadge status={sbbkTarget.status} />
              </div>

              {/* Identitas Donor & Penerima */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                    Puskesmas Donor (Pengirim)
                  </div>
                  <div className="mt-1 font-heading text-sm font-bold text-ink">
                    {sbbkTarget.donor?.name || '-'}
                  </div>
                  <div className="font-mono text-xs text-ink-muted">
                    {sbbkTarget.donor?.code} &middot; {sbbkTarget.donor?.district}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-muted">{sbbkTarget.donor?.address}</div>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                    Puskesmas Penerima (Tujuan)
                  </div>
                  <div className="mt-1 font-heading text-sm font-bold text-ink">
                    {sbbkTarget.receiver?.name || '-'}
                  </div>
                  <div className="font-mono text-xs text-ink-muted">
                    {sbbkTarget.receiver?.code} &middot; {sbbkTarget.receiver?.district}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-muted">
                    {sbbkTarget.receiver?.address}
                  </div>
                </div>
              </div>

              {/* Detail Barang & Parameter */}
              <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <div className="text-ink-muted">Nama Obat &amp; Kekuatan</div>
                  <div className="mt-0.5 font-semibold text-ink">
                    {sbbkTarget.medicine?.generic_name} {sbbkTarget.medicine?.strength}
                  </div>
                </div>
                <div>
                  <div className="text-ink-muted">Nomor Batch &amp; Kedaluwarsa</div>
                  <div className="mt-0.5 font-mono font-semibold text-ink">
                    {sbbkTarget.batch?.batch_number || '-'} &middot; ED{' '}
                    {sbbkTarget.batch?.expiry_date || '-'}
                  </div>
                </div>
                <div>
                  <div className="text-ink-muted">Jumlah Disetujui / Dikirim</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-ink">
                    {sbbkTarget.approved_qty ?? sbbkTarget.requested_qty}{' '}
                    {sbbkTarget.medicine?.unit}
                  </div>
                </div>
                <div>
                  <div className="text-ink-muted">Skor MCDS &amp; Penanganan</div>
                  <div className="mt-0.5 font-mono font-semibold text-ink">
                    Skor {sbbkTarget.recommendation_score ?? sbbkTarget.mcds_score ?? '-'} &middot;{' '}
                    {sbbkTarget.medicine?.storage_condition === 'cold_chain_2_8c'
                      ? 'Cold Chain 2-8C'
                      : 'Suhu Ruang'}
                  </div>
                </div>
              </div>

              {/* Stempel Verifikasi Token 6-Digit */}
              <div
                className={cn(
                  'rounded-xl border px-3.5 py-2.5 text-xs',
                  sbbkTarget.status === 'completed'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : cn(theme.pillBg, theme.pillBorder, theme.pillText),
                )}
              >
                {sbbkTarget.status === 'completed' ? (
                  <div className="font-medium">
                    <span className="font-mono font-bold">VERIFIKASI TOKEN 6-DIGIT SAH</span> &middot;
                    Diterima pada{' '}
                    <span className="font-mono">
                      {formatDateTimeID(
                        sbbkTarget.delivery?.delivered_at || sbbkTarget.updated_at,
                      )}
                    </span>
                  </div>
                ) : (
                  <div className="font-medium">
                    Token Serah Terima Kurir:{' '}
                    <span className="font-mono font-bold tracking-wider">
                      {sbbkTarget.delivery?.handover_token || '-'}
                    </span>{' '}
                    (menunggu konfirmasi penerima di lokasi tujuan).
                  </div>
                )}
              </div>

              {/* Blok Tanda Tangan */}
              <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 text-center text-xs sm:grid-cols-3">
                <div className="flex flex-col justify-between gap-8 rounded-xl border border-dashed border-slate-300 p-3">
                  <span className="font-semibold text-ink-muted">Apoteker Donor</span>
                  <div className="border-t border-slate-200 pt-1.5 font-medium text-ink">
                    {sbbkTarget.approved_by_name || 'Apoteker Donor'}
                  </div>
                </div>
                <div className="flex flex-col justify-between gap-8 rounded-xl border border-dashed border-slate-300 p-3">
                  <span className="font-semibold text-ink-muted">Kurir Logistik</span>
                  <div className="border-t border-slate-200 pt-1.5 font-medium text-ink">
                    {sbbkTarget.courier?.name || 'Petugas Logistik'}
                  </div>
                </div>
                <div className="flex flex-col justify-between gap-8 rounded-xl border border-dashed border-slate-300 p-3">
                  <span className="font-semibold text-ink-muted">Apoteker Penerima</span>
                  <div className="border-t border-slate-200 pt-1.5 font-medium text-ink">
                    {sbbkTarget.requested_by_name || 'Apoteker Penerima'}
                  </div>
                </div>
              </div>
            </div>

            <div className="no-print flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSbbkTarget(null)}
                className="min-h-[44px] rounded-full px-4"
              >
                Tutup
              </Button>
              <Button
                type="button"
                onClick={() => window.print()}
                className={cn('min-h-[44px] rounded-full px-5 font-semibold', theme.solidBtn)}
              >
                <Printer data-icon="inline-start" aria-hidden="true" />
                <span>Cetak / Simpan PDF</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Konfirmasi Pembatalan Pengajuan */}
      <Modal
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setCancelTarget(null)
            setCancelReason('')
          }
        }}
        title="Batalkan Pengajuan Redistribusi"
        description={
          cancelTarget
            ? `${cancelTarget.request_code} · ${cancelTarget.medicine?.generic_name} (${cancelTarget.approved_qty ?? cancelTarget.requested_qty} ${cancelTarget.medicine?.unit})`
            : ''
        }
      >
        {cancelTarget && (
          <div className="flex flex-col gap-4">
            <p className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-900">
              Pembatalan akan langsung melepaskan kunci stok sementara (reserved) pada{' '}
              <strong>{cancelTarget.donor?.name}</strong> dan dicatat permanen ke Audit Trail.
            </p>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cancel-reason-input" className="block text-sm font-medium text-ink">
                Alasan Pembatalan Wajib
              </label>
              <textarea
                id="cancel-reason-input"
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Contoh: Kebutuhan sudah terpenuhi dari pengiriman rutin gudang kota."
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-ink placeholder:text-ink-muted focus:border-ink"
              />
              <span className="text-xs text-ink-muted">Minimal 5 karakter.</span>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCancelTarget(null)
                  setCancelReason('')
                }}
                className="min-h-[44px] rounded-full px-4"
              >
                Kembali
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={cancelMutation.isPending || cancelReason.trim().length < 5}
                onClick={() =>
                  cancelMutation.mutate({
                    requestId: cancelTarget.id,
                    reason: cancelReason,
                  })
                }
                className="min-h-[44px] rounded-full px-5 font-semibold"
              >
                {cancelMutation.isPending ? 'Membatalkan...' : 'Konfirmasi Batalkan'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
