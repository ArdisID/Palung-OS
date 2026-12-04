import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  KeyRound,
  MapPin,
  Navigation,
  Package,
  Phone,
  Route,
  Snowflake,
  Truck,
} from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/Button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { FormField } from '@/components/ui/FormField'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateView'
import { ColdChainBadge, WorkflowStatusBadge } from '@/components/ui/StatusBadge'
import { courierService, dashboardService, USE_MOCK } from '@/lib/serviceAdapter'
import { cn, formatDateID, formatDateTimeID } from '@/lib/utils'
import { useAuthStore } from '@/stores/useAuthStore'

const CommandCenterMap = lazy(() => import('@/features/dashboard/CommandCenterMap'))

function CourierTasksSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-5">
      <span className="sr-only">Memuat daftar tugas pengantaran...</span>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-36 rounded-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((idx) => (
          <Card key={idx} className="rounded-3xl">
            <CardContent className="flex items-center justify-between gap-3 p-5">
              <div className="flex flex-col gap-2">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-7 w-16" />
              </div>
              <Skeleton className="h-12 w-20 rounded-xl" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="rounded-3xl lg:col-span-7">
          <CardContent className="flex flex-col gap-4 p-5">
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-full" />
          </CardContent>
        </Card>
        <Card className="rounded-3xl lg:col-span-5">
          <CardContent className="p-5">
            <Skeleton className="h-72 w-full rounded-2xl" />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/**
 * Pure SVG segmented radial gauge displaying real manifest completion ratio.
 */
function SegmentedCompletionGauge({ completedCount, totalCount, activeCount }) {
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0
  const segments = 24
  const filledCount = Math.round((pct / 100) * segments)
  const radius = 50
  const cx = 64
  const cy = 64

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative flex size-32 items-center justify-center">
        <svg viewBox="0 0 128 128" className="size-full" aria-hidden="true">
          {Array.from({ length: segments }).map((_, idx) => {
            const angleDeg = -90 + (idx / segments) * 360
            const rad = (angleDeg * Math.PI) / 180
            const x1 = cx + Math.cos(rad) * (radius - 9)
            const y1 = cy + Math.sin(rad) * (radius - 9)
            const x2 = cx + Math.cos(rad) * radius
            const y2 = cy + Math.sin(rad) * radius
            const isFilled = idx < filledCount
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isFilled ? '#0F766E' : '#E2E8F0'}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            )
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-heading text-2xl font-bold tabular-nums tracking-tight text-ink">
            {pct}%
          </span>
          <span className="text-[11px] font-medium text-ink-muted">Selesai</span>
        </div>
      </div>

      <div className="grid w-full grid-cols-2 gap-2 text-center text-xs">
        <div className="rounded-xl bg-mist px-2.5 py-2">
          <div className="font-mono text-sm font-bold tabular-nums text-brand-700">
            {completedCount}
          </div>
          <div className="text-[11px] text-ink-muted">Terkirim</div>
        </div>
        <div className="rounded-xl bg-mist px-2.5 py-2">
          <div className="font-mono text-sm font-bold tabular-nums text-ink">{activeCount}</div>
          <div className="text-[11px] text-ink-muted">Berjalan</div>
        </div>
      </div>
    </div>
  )
}

/**
 * Pure SVG stepped route dot graph displaying distance progression across deliveries.
 */
function RouteDistanceDots({ distances }) {
  const width = 96
  const height = 42
  const pad = 6
  const safeVals = distances.length >= 2 ? distances : [distances[0] || 2.1, distances[0] || 4.0]
  const max = Math.max(...safeVals, 1)

  const coords = safeVals.map((val, idx) => {
    const x = pad + (idx / (safeVals.length - 1)) * (width - pad * 2)
    const y = height - pad - (val / max) * (height - pad * 2)
    return [Number(x.toFixed(1)), Number(y.toFixed(1))]
  })
  const points = coords.map(([x, y]) => `${x},${y}`).join(' ')

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-11 w-24 shrink-0" aria-hidden="true">
      <line x1={pad} y1={12} x2={width - pad} y2={12} stroke="#E2E8F0" strokeDasharray="2 2" />
      <line x1={pad} y1={28} x2={width - pad} y2={28} stroke="#E2E8F0" strokeDasharray="2 2" />
      <polyline
        fill="none"
        stroke="#0F766E"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      {coords.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={idx === coords.length - 1 ? 3.5 : 2.5}
          fill={idx === coords.length - 1 ? '#0B1120' : '#0F766E'}
        />
      ))}
    </svg>
  )
}

function DeliveryRouteCard({ item, mapFacilities, onFocusFacility }) {
  const isInTransit = item.status === 'in_transit'
  const progressPct = isInTransit ? 70 : 35
  const donorFac =
    mapFacilities.find((f) => f.id === item.request?.donor_facility_id) || item.donor
  const receiverFac =
    mapFacilities.find((f) => f.id === item.request?.receiver_facility_id) || item.receiver

  const steps = [
    {
      label: 'Disetujui Donor',
      detail: item.donor?.name || 'Puskesmas Donor',
      done: true,
      current: false,
    },
    {
      label: 'Ditugaskan ke Kurir',
      detail: `${item.request?.distance_km ?? '-'} km`,
      done: true,
      current: !isInTransit,
    },
    {
      label: 'Dalam Perjalanan',
      detail: item.picked_up_at
        ? formatDateTimeID(item.picked_up_at)
        : 'Menunggu ambil paket',
      done: isInTransit,
      current: isInTransit,
    },
    {
      label: 'Verifikasi Token 6-Digit',
      detail: 'Tukar kode di tujuan',
      done: false,
      current: false,
    },
  ]

  return (
    <div className="grid gap-4 md:grid-cols-12">
      {/* Electric Lime-Mint Route Spotlight Card (matching Dropify center route visual) */}
      <div className="flex flex-col justify-between gap-3.5 rounded-2xl border border-lime-border bg-lime p-4 text-ink md:col-span-5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="whitespace-nowrap font-mono text-[11px] font-bold">
            {donorFac?.code || 'DONOR'}
          </span>
          <div className="flex min-w-[36px] flex-1 items-center justify-center" aria-hidden="true">
            <div className="h-px flex-1 border-t-2 border-dashed border-ink/40" />
            <div className="mx-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-lime">
              <Truck className="size-3.5" />
            </div>
            <div className="h-px flex-1 border-t-2 border-dashed border-ink/40" />
          </div>
          <span className="whitespace-nowrap font-mono text-[11px] font-bold">
            {receiverFac?.code || 'TUJUAN'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => donorFac?.id && onFocusFacility(donorFac.id)}
            className="min-h-[36px] flex-1 rounded-lg bg-ink/10 px-2.5 py-1.5 text-left text-[11px] font-bold text-ink transition-colors hover:bg-ink/15"
            title={item.donor?.name}
          >
            <span className="block text-[9px] font-semibold uppercase tracking-wide text-ink/70">
              Asal
            </span>
            <span className="whitespace-nowrap">{item.donor?.name?.replace('Puskesmas ', '')}</span>
          </button>

          <button
            type="button"
            onClick={() => receiverFac?.id && onFocusFacility(receiverFac.id)}
            className="min-h-[36px] flex-1 rounded-lg bg-ink px-2.5 py-1.5 text-left text-[11px] font-bold text-white transition-colors hover:bg-slate-800"
            title={item.receiver?.name}
          >
            <span className="block text-[9px] font-semibold uppercase tracking-wide text-lime">
              Tujuan
            </span>
            <span className="whitespace-nowrap">
              {item.receiver?.name?.replace('Puskesmas ', '')}
            </span>
          </button>
        </div>

        <div className="flex items-center justify-between border-t border-ink/15 pt-2.5 text-xs font-medium">
          <div>
            <div className="text-[10px] uppercase tracking-wide text-ink/75">Jarak Tempuh</div>
            <div className="font-mono text-sm font-bold tabular-nums">
              {item.request?.distance_km ?? '-'} km
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wide text-ink/75">Estimasi</div>
            <div className="font-mono text-sm font-bold tabular-nums">
              ~{item.request?.estimated_minutes ?? '-'} mnt
            </div>
          </div>
        </div>
      </div>

      {/* 4-Step Delivery Timeline */}
      <div className="flex flex-col justify-between gap-3 md:col-span-7">
        <ol className="flex flex-col gap-2">
          {steps.map((step) => (
            <li key={step.label} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full border',
                    step.current
                      ? 'border-ink bg-ink text-lime'
                      : step.done
                        ? 'border-brand-700 bg-teal-50 text-brand-700'
                        : 'border-slate-300 bg-white text-slate-400',
                  )}
                >
                  <span
                    className={cn(
                      'size-1.5 rounded-full',
                      step.current
                        ? 'bg-lime'
                        : step.done
                          ? 'bg-brand-700'
                          : 'bg-slate-300',
                    )}
                  />
                </span>
                <span
                  className={cn(
                    'truncate',
                    step.current
                      ? 'font-bold text-ink'
                      : step.done
                        ? 'font-medium text-ink'
                        : 'text-ink-muted',
                  )}
                >
                  {step.label}
                </span>
              </div>
              <span className="max-w-[145px] truncate font-mono text-[11px] text-ink-muted">
                {step.detail}
              </span>
            </li>
          ))}
        </ol>

        <div className="flex flex-col gap-1.5 rounded-xl bg-mist px-3 py-2.5">
          <div className="flex items-center justify-between text-[11px] font-medium">
            <span className="text-ink-muted">Progres Pengiriman</span>
            <span className="font-mono font-bold text-ink">{progressPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-brand-700 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export function CourierTasksPage() {
  const user = useAuthStore((s) => s.user)
  const queryClient = useQueryClient()

  const [selectedDeliveryId, setSelectedDeliveryId] = useState(null)
  const [focusedFacilityId, setFocusedFacilityId] = useState(null)
  const [handoverTarget, setHandoverTarget] = useState(null)
  const [tokenInput, setTokenInput] = useState('')
  const [notesInput, setNotesInput] = useState('')
  const [tokenError, setTokenError] = useState(null)

  const deliveriesQuery = useQuery({
    queryKey: ['courier-deliveries'],
    queryFn: () => courierService.getDeliveries(),
  })

  const mapQuery = useQuery({
    queryKey: ['dashboard-map'],
    queryFn: () => dashboardService.getMapData(),
  })

  const pickupMutation = useMutation({
    mutationFn: (deliveryId) =>
      courierService.pickupDelivery({ deliveryId, actor: user }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courier-deliveries'] })
      queryClient.invalidateQueries({ queryKey: ['redistribution-requests'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-map'] })
      toast.success('Status diperbarui menjadi Dalam Perjalanan.')
    },
    onError: (err) => {
      toast.error(err.message || 'Gagal mencatat pengambilan barang.')
    },
  })

  const completeMutation = useMutation({
    mutationFn: ({ deliveryId, handoverToken, deliveryNotes }) =>
      courierService.completeDelivery({
        deliveryId,
        handoverToken,
        deliveryNotes,
        actor: user,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courier-deliveries'] })
      queryClient.invalidateQueries({ queryKey: ['redistribution-requests'] })
      queryClient.invalidateQueries({ queryKey: ['inventory-batches'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-map'] })
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] })
      toast.success('Serah terima terverifikasi. Stok penerima & audit log diperbarui.')
      setHandoverTarget(null)
      setTokenInput('')
      setNotesInput('')
      setTokenError(null)
    },
    onError: (err) => {
      setTokenError(err.message || 'Token serah terima tidak valid.')
    },
  })

  const allDeliveries = useMemo(() => deliveriesQuery.data ?? [], [deliveriesQuery.data])
  const activeDeliveries = useMemo(
    () => allDeliveries.filter((d) => ['assigned', 'in_transit'].includes(d.status)),
    [allDeliveries],
  )
  const completedDeliveries = useMemo(
    () => allDeliveries.filter((d) => d.status === 'delivered'),
    [allDeliveries],
  )

  if (deliveriesQuery.isLoading) {
    return <CourierTasksSkeleton />
  }

  if (deliveriesQuery.isError) {
    return (
      <ErrorState
        title="Gagal memuat tugas kurir"
        onRetry={() => deliveriesQuery.refetch()}
      />
    )
  }

  const selectedDelivery =
    activeDeliveries.find((d) => d.id === selectedDeliveryId) || activeDeliveries[0] || null
  const secondaryDeliveries = selectedDelivery
    ? activeDeliveries.filter((d) => d.id !== selectedDelivery.id)
    : []

  const coldChainActiveCount = activeDeliveries.filter((d) => d.requires_cold_chain).length
  const totalActiveKm = activeDeliveries.reduce(
    (sum, d) => sum + Number(d.request?.distance_km || 0),
    0,
  )
  const totalActiveMinutes = activeDeliveries.reduce(
    (sum, d) => sum + Number(d.request?.estimated_minutes || 0),
    0,
  )
  const distanceSeries = allDeliveries
    .map((d) => Number(d.request?.distance_km || 0))
    .filter((v) => v > 0)

  const mapFacilities = mapQuery.data?.facilities || []
  const mapActiveRoutes = selectedDelivery
    ? [
        {
          id: selectedDelivery.request?.id || selectedDelivery.id,
          request_code: selectedDelivery.request?.request_code,
          approved_qty: selectedDelivery.request?.approved_qty,
          requested_qty: selectedDelivery.request?.requested_qty,
          medicine: selectedDelivery.medicine,
          donor: selectedDelivery.donor,
          receiver: selectedDelivery.receiver,
        },
      ]
    : mapQuery.data?.activeRoutes || []

  const effectiveMapFacilityId =
    focusedFacilityId ||
    selectedDelivery?.request?.receiver_facility_id ||
    mapFacilities[0]?.id

  function openHandoverModal(delivery) {
    setHandoverTarget(delivery)
    setTokenInput('')
    setNotesInput('')
    setTokenError(null)
  }

  function handleHandoverSubmit(e) {
    e.preventDefault()
    if (!/^\d{6}$/.test(tokenInput.trim())) {
      setTokenError('Masukkan 6 digit angka kode verifikasi dari Apoteker penerima.')
      return
    }
    completeMutation.mutate({
      deliveryId: handoverTarget.id,
      handoverToken: tokenInput,
      deliveryNotes: notesInput,
    })
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">
            Manifest Pengantaran Aktif
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Pastikan syarat suhu Cold Chain 2-8C terpenuhi dan tukar token 6-digit dengan Apoteker
            penerima saat tiba di tujuan.
          </p>
        </div>

        <Badge variant="outline" className="rounded-full bg-white px-3.5 py-1.5 font-medium">
          <span className="font-mono font-bold text-ink">{activeDeliveries.length}</span>
          <span>Tugas Aktif</span>
          <span>&middot;</span>
          <span className="font-mono font-bold text-brand-700">{completedDeliveries.length}</span>
          <span>Selesai</span>
        </Badge>
      </div>

      {/* Top 3 Dropify-Style Bento KPI Cards */}
      <section aria-label="Ringkasan statistik kurir" className="grid gap-4 sm:grid-cols-3">
        {/* KPI 1: Total Manifest + Mini Bar Visual */}
        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-card">
          <CardContent className="flex items-end justify-between gap-3 p-5">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-ink-muted">Total Manifest</span>
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-white">
                  <Package className="size-4" aria-hidden="true" />
                </span>
                <span className="font-heading text-3xl font-bold tabular-nums tracking-tight text-ink">
                  {allDeliveries.length}
                </span>
              </div>
              <span className="text-[11px] font-medium text-ink-muted">
                {activeDeliveries.length} berjalan &middot; {completedDeliveries.length} terkirim
              </span>
            </div>

            <div className="flex h-12 items-end gap-1.5 pb-1" aria-hidden="true">
              <span
                className="w-2.5 rounded-t bg-slate-200"
                style={{ height: `${Math.min(44, Math.max(12, allDeliveries.length * 10))}px` }}
              />
              <span
                className="w-2.5 rounded-t bg-lime"
                style={{ height: `${Math.min(44, Math.max(12, activeDeliveries.length * 18))}px` }}
              />
              <span
                className="w-2.5 rounded-t bg-brand-700"
                style={{
                  height: `${Math.min(44, Math.max(12, completedDeliveries.length * 18))}px`,
                }}
              />
            </div>
          </CardContent>
        </Card>

        {/* KPI 2: Cold Chain Supervision + Range Pill Bars */}
        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-card">
          <CardContent className="flex items-end justify-between gap-3 p-5">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-ink-muted">Muatan Cold Chain</span>
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-brand-700">
                  <Snowflake className="size-4" aria-hidden="true" />
                </span>
                <span className="font-heading text-3xl font-bold tabular-nums tracking-tight text-ink">
                  {coldChainActiveCount}
                </span>
              </div>
              <span className="text-[11px] font-medium text-ink-muted">
                Wajib Cool Box suhu 2-8C
              </span>
            </div>

            <div className="flex h-12 items-center gap-1.5 pb-1" aria-hidden="true">
              {[24, 34, 28, 38, 30].map((h, i) => (
                <div key={i} className="flex flex-col items-center">
                  <span
                    className={cn(
                      'w-1.5 rounded-full',
                      i < coldChainActiveCount + 2 ? 'bg-brand-700' : 'bg-slate-200',
                    )}
                    style={{ height: `${h}px` }}
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* KPI 3: Active Route Distance + Stepped Route Dots */}
        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-card">
          <CardContent className="flex items-end justify-between gap-3 p-5">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-ink-muted">Jarak Rute Aktif</span>
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime text-ink">
                  <Route className="size-4" aria-hidden="true" />
                </span>
                <span className="font-heading text-3xl font-bold tabular-nums tracking-tight text-ink">
                  {totalActiveKm.toFixed(1)}
                  <span className="ml-1 text-base font-semibold text-ink-muted">km</span>
                </span>
              </div>
              <span className="text-[11px] font-medium text-ink-muted">
                Estimasi total ~{totalActiveMinutes} menit
              </span>
            </div>

            <RouteDistanceDots distances={distanceSeries} />
          </CardContent>
        </Card>
      </section>

      {/* Main Content Area: Empty State vs 12-Col Dropify Bento */}
      {activeDeliveries.length === 0 || !selectedDelivery ? (
        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-card">
          <CardContent className="p-6">
            <EmptyState
              title="Tidak ada pengantaran aktif saat ini"
              description="Tugas baru akan muncul otomatis setelah Puskesmas donor menyetujui permintaan redistribusi."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Bento Column (Order 1 on Mobile & Desktop -> Form/Action First for Field Couriers!) */}
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
            {/* Switcher if multiple active deliveries exist */}
            {activeDeliveries.length > 1 && (
              <div
                role="tablist"
                aria-label="Pilih pengiriman aktif untuk inspeksi peta"
                className="flex flex-wrap gap-2"
              >
                {activeDeliveries.map((item) => {
                  const isCurrent = item.id === selectedDelivery.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      onClick={() => {
                        setSelectedDeliveryId(item.id)
                        setFocusedFacilityId(null)
                      }}
                      className={cn(
                        'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors',
                        isCurrent
                          ? 'border-ink bg-ink text-white'
                          : 'border-slate-200 bg-white text-ink hover:bg-mist',
                      )}
                    >
                      <span className="font-mono">{item.request?.request_code}</span>
                      <span>&middot;</span>
                      <span>{item.medicine?.generic_name}</span>
                    </button>
                  )
                })}
              </div>
            )}

            {/* Spotlight Card: Route Info + 4-Step Timeline + Primary CTA */}
            <Card className="rounded-3xl border-slate-200/80 bg-white shadow-card">
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="font-heading text-base font-bold text-ink">
                    Info Pengiriman
                  </CardTitle>
                  <span className="rounded-full bg-mist px-2.5 py-0.5 font-mono text-xs font-bold text-brand-700">
                    {selectedDelivery.request?.request_code}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <WorkflowStatusBadge status={selectedDelivery.status} />
                  {selectedDelivery.requires_cold_chain && <ColdChainBadge />}
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-5 pt-4">
                <DeliveryRouteCard
                  item={selectedDelivery}
                  mapFacilities={mapFacilities}
                  onFocusFacility={setFocusedFacilityId}
                />

                <div>
                  {selectedDelivery.status === 'assigned' ? (
                    <Button
                      size="lg"
                      variant="ink"
                      className="w-full rounded-full font-semibold"
                      disabled={pickupMutation.isPending}
                      onClick={() => pickupMutation.mutate(selectedDelivery.id)}
                    >
                      <Truck className="size-4" aria-hidden="true" />
                      <span>
                        {pickupMutation.isPending
                          ? 'Memperbarui Status...'
                          : 'Ambil Paket & Mulai Pengiriman'}
                      </span>
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      variant="ink"
                      className="w-full rounded-full font-semibold"
                      onClick={() => openHandoverModal(selectedDelivery)}
                    >
                      <CheckCircle2 className="size-4 text-lime" aria-hidden="true" />
                      <span>Input Token Serah Terima (6-Digit)</span>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Bento Sub-Row: Package Details + Radial Manifest Completion Gauge */}
            <div className="grid gap-4 sm:grid-cols-12">
              {/* Package Details Card */}
              <Card className="rounded-3xl border-slate-200/80 bg-white shadow-card sm:col-span-7">
                <CardHeader className="pb-2">
                  <CardTitle className="font-heading text-base font-bold text-ink">
                    Detail Paket Obat
                  </CardTitle>
                  <CardDescription className="text-xs text-ink-muted">
                    Verifikasi fisik kemasan, batch, dan kontak tujuan.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <div>
                    <div className="font-heading text-base font-bold text-ink">
                      {selectedDelivery.medicine?.generic_name}{' '}
                      {selectedDelivery.medicine?.strength}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded-md bg-mist px-2 py-0.5 font-mono font-semibold text-ink">
                        {selectedDelivery.request?.approved_qty ||
                          selectedDelivery.request?.requested_qty}{' '}
                        {selectedDelivery.medicine?.unit}
                      </span>
                      <span className="rounded-md bg-mist px-2 py-0.5 font-mono text-ink-muted">
                        Batch {selectedDelivery.batch?.batch_number}
                      </span>
                      {selectedDelivery.batch?.expiry_date && (
                        <span className="rounded-md bg-mist px-2 py-0.5 font-mono text-ink-muted">
                          Exp {formatDateID(selectedDelivery.batch.expiry_date)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-2 rounded-2xl bg-mist p-3 text-xs">
                    <div>
                      <div className="font-semibold text-ink">
                        Asal: {selectedDelivery.donor?.name}
                      </div>
                      <div className="text-ink-muted">{selectedDelivery.donor?.address}</div>
                    </div>
                    <div className="border-t border-slate-200/70 pt-2">
                      <div className="flex items-center gap-1 font-semibold text-ink">
                        <MapPin className="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
                        <span>Tujuan: {selectedDelivery.receiver?.name}</span>
                      </div>
                      <div className="text-ink-muted">{selectedDelivery.receiver?.address}</div>
                      {selectedDelivery.receiver?.phone && (
                        <a
                          href={`tel:${selectedDelivery.receiver.phone.replace(/[^+\d]/g, '')}`}
                          className="mt-1 inline-flex min-h-[36px] items-center gap-1.5 font-mono font-medium text-brand-700 hover:underline"
                        >
                          <Phone className="size-3.5" aria-hidden="true" />
                          <span>{selectedDelivery.receiver.phone}</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {selectedDelivery.delivery_notes && (
                    <div className="rounded-xl border border-slate-200/80 px-3 py-2 text-xs text-ink-muted">
                      <strong className="text-ink">Instruksi:</strong>{' '}
                      {selectedDelivery.delivery_notes}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Manifest Completion Segmented Gauge Card */}
              <Card className="flex flex-col justify-between rounded-3xl border-slate-200/80 bg-white shadow-card sm:col-span-5">
                <CardHeader className="pb-1">
                  <CardTitle className="font-heading text-base font-bold text-ink">
                    Progres Manifest
                  </CardTitle>
                  <CardDescription className="text-xs text-ink-muted">
                    Rasio pengantaran selesai hari ini.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-2">
                  <SegmentedCompletionGauge
                    completedCount={completedDeliveries.length}
                    totalCount={allDeliveries.length}
                    activeCount={activeDeliveries.length}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Additional Active Deliveries Queue (if > 1 active delivery) */}
            {secondaryDeliveries.length > 0 && (
              <div className="flex flex-col gap-3">
                <h2 className="font-heading text-sm font-bold text-ink">
                  Tugas Aktif Lainnya ({secondaryDeliveries.length})
                </h2>
                {secondaryDeliveries.map((item) => (
                  <Card
                    key={item.id}
                    className="rounded-2xl border-slate-200/80 bg-white shadow-card"
                  >
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-brand-700">
                            {item.request?.request_code}
                          </span>
                          <WorkflowStatusBadge status={item.status} />
                          {item.requires_cold_chain && <ColdChainBadge />}
                        </div>
                        <div className="mt-1 font-heading text-sm font-bold text-ink">
                          {item.medicine?.generic_name} {item.medicine?.strength} (
                          {item.request?.approved_qty || item.request?.requested_qty}{' '}
                          {item.medicine?.unit})
                        </div>
                        <div className="text-xs text-ink-muted">
                          {item.donor?.name} &rarr; {item.receiver?.name}
                        </div>
                      </div>

                      {item.status === 'assigned' ? (
                        <Button
                          variant="ink"
                          size="sm"
                          disabled={pickupMutation.isPending}
                          onClick={() => pickupMutation.mutate(item.id)}
                          className="min-h-[44px] rounded-full px-4"
                        >
                          <Truck className="size-4" aria-hidden="true" />
                          <span>Ambil Paket &amp; Mulai Pengiriman</span>
                        </Button>
                      ) : (
                        <Button
                          variant="ink"
                          size="sm"
                          onClick={() => openHandoverModal(item)}
                          className="min-h-[44px] rounded-full px-4"
                        >
                          <CheckCircle2 className="size-4 text-lime" aria-hidden="true" />
                          <span>Input Token Serah Terima (6-Digit)</span>
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Right Bento Column: Tall Map Overview Panel */}
          <div className="lg:col-span-5">
            <Card className="flex h-full flex-col rounded-3xl border-slate-200/80 bg-white shadow-card">
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="font-heading text-base font-bold text-ink">
                    Peta Rute Pengantaran
                  </CardTitle>
                  <CardDescription className="text-xs text-ink-muted">
                    {selectedDelivery.donor?.name?.replace('Puskesmas ', '')} &rarr;{' '}
                    {selectedDelivery.receiver?.name?.replace('Puskesmas ', '')}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setFocusedFacilityId(selectedDelivery.request?.donor_facility_id || null)
                    }
                    className={cn(
                      'min-h-[38px] rounded-full border px-3 text-xs font-medium transition-colors',
                      focusedFacilityId === selectedDelivery.request?.donor_facility_id
                        ? 'border-ink bg-ink text-white'
                        : 'border-slate-200 bg-white text-ink hover:bg-mist',
                    )}
                  >
                    Asal
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFocusedFacilityId(selectedDelivery.request?.receiver_facility_id || null)
                    }
                    className={cn(
                      'min-h-[38px] rounded-full border px-3 text-xs font-medium transition-colors',
                      !focusedFacilityId ||
                        focusedFacilityId === selectedDelivery.request?.receiver_facility_id
                        ? 'border-ink bg-ink text-white'
                        : 'border-slate-200 bg-white text-ink hover:bg-mist',
                    )}
                  >
                    Tujuan
                  </button>
                </div>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col gap-3">
                {mapFacilities.length === 0 ? (
                  <Skeleton className="h-[300px] w-full rounded-2xl lg:h-[520px]" />
                ) : (
                  <Suspense
                    fallback={<Skeleton className="h-[300px] w-full rounded-2xl lg:h-[520px]" />}
                  >
                    <CommandCenterMap
                      facilities={mapFacilities}
                      activeRoutes={mapActiveRoutes}
                      selectedFacilityId={effectiveMapFacilityId}
                      onSelectFacility={setFocusedFacilityId}
                      containerClassName="h-[280px] rounded-2xl sm:h-[340px] lg:h-[510px]"
                    />
                  </Suspense>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-mist px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <Navigation className="size-3.5 text-brand-700" aria-hidden="true" />
                    <span>Koridor Aktif: {selectedDelivery.request?.request_code}</span>
                  </span>
                  <span className="font-mono font-semibold text-brand-700">
                    {selectedDelivery.request?.distance_km ?? '-'} km (~
                    {selectedDelivery.request?.estimated_minutes ?? '-'} mnt)
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Handover Verification Modal */}
      <Modal
        open={Boolean(handoverTarget)}
        onOpenChange={(open) => {
          if (!open) setHandoverTarget(null)
        }}
        title="Verifikasi Serah Terima Fisik"
        description={
          handoverTarget
            ? `${handoverTarget.request?.request_code} ke ${handoverTarget.receiver?.name}`
            : ''
        }
      >
        {handoverTarget && (
          <form onSubmit={handleHandoverSubmit} noValidate className="flex flex-col gap-4">
            {USE_MOCK && (
              <div className="rounded-xl border border-slate-200 bg-mist px-3.5 py-2.5 text-xs text-ink-muted">
                <div className="flex items-center gap-1.5 font-semibold text-ink">
                  <KeyRound className="size-3.5 text-brand-700" aria-hidden="true" />
                  <span>Info Pengujian Simulasi Lokal</span>
                </div>
                <p className="mt-1">
                  Token milik Apoteker penerima untuk pengantaran ini:{' '}
                  <strong className="font-mono text-sm text-brand-700">
                    {handoverTarget.handover_token}
                  </strong>
                </p>
              </div>
            )}

            <FormField
              id="handover-token"
              type="text"
              inputMode="numeric"
              maxLength={6}
              label="Kode Serah Terima (6-Digit)"
              placeholder="Contoh: 482915"
              inputClassName="font-mono text-lg tracking-widest"
              value={tokenInput}
              onChange={(e) => {
                setTokenInput(e.target.value)
                if (tokenError) setTokenError(null)
              }}
              error={tokenError}
            />

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="delivery-notes"
                className="block text-sm font-medium text-ink"
              >
                Catatan Serah Terima (Opsional)
              </label>
              <textarea
                id="delivery-notes"
                rows={2}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Contoh: Diterima oleh petugas farmasi dalam kondisi segel utuh."
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-ink placeholder:text-slate-500 focus:border-ink"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button variant="ghost" onClick={() => setHandoverTarget(null)}>
                Batal
              </Button>
              <Button
                type="submit"
                variant="ink"
                disabled={completeMutation.isPending}
                className="rounded-full"
              >
                {completeMutation.isPending ? 'Memverifikasi...' : 'Selesaikan Pengantaran'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
