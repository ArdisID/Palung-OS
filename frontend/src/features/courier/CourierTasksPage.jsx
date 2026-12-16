import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  Truck,
} from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { toast } from 'sonner'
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
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Memuat daftar tugas pengantaran...</span>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-40 rounded-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((idx) => (
          <Card key={idx} className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
            <CardContent className="flex flex-col gap-2.5 p-5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-4 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs lg:col-span-7">
          <CardContent className="flex flex-col gap-4 p-5">
            <Skeleton className="h-44 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-full" />
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs lg:col-span-5">
          <CardContent className="p-5">
            <Skeleton className="h-72 w-full rounded-xl" />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/**
 * Pure SVG segmented radial gauge displaying manifest completion ratio.
 */
function SegmentedCompletionGauge({ completedCount, totalCount, activeCount }) {
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0
  const segments = 24
  const filledCount = Math.round((pct / 100) * segments)
  const radius = 50
  const cx = 64
  const cy = 64

  return (
    <div className="flex flex-col items-center gap-4">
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
                stroke={isFilled ? '#002CF3' : '#DCE6FA'}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            )
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-heading text-2xl font-semibold tabular-nums tracking-tight text-[#06076A]">
            {pct}%
          </span>
          <span className="text-xs font-medium text-[#64748B]">Selesai</span>
        </div>
      </div>

      <div className="grid w-full grid-cols-2 gap-2 text-center text-xs">
        <div className="rounded-xl border border-[#DCE6FA] bg-[#F8FAFE] px-3 py-2">
          <div className="font-mono text-sm font-semibold tabular-nums text-[#0F766E]">
            {completedCount}
          </div>
          <div className="text-xs text-[#64748B]">Terkirim</div>
        </div>
        <div className="rounded-xl border border-[#DCE6FA] bg-[#F8FAFE] px-3 py-2">
          <div className="font-mono text-sm font-semibold tabular-nums text-[#06076A]">
            {activeCount}
          </div>
          <div className="text-xs text-[#64748B]">Berjalan</div>
        </div>
      </div>
    </div>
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
      {/* Corridor Route Spotlight */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#DCE6FA] border-l-[3px] border-l-[#002CF3] bg-[#F8FAFE] p-4 md:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <span className="whitespace-nowrap font-mono text-xs font-medium text-[#06076A]">
            {donorFac?.code || 'DONOR'}
          </span>
          <div className="flex min-w-[36px] flex-1 items-center justify-center" aria-hidden="true">
            <div className="h-px flex-1 border-t-2 border-dashed border-[#BFDBFE]" />
            <div className="mx-1.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#002CF3] text-white">
              <Truck className="size-4" strokeWidth={1.5} />
            </div>
            <div className="h-px flex-1 border-t-2 border-dashed border-[#BFDBFE]" />
          </div>
          <span className="whitespace-nowrap font-mono text-xs font-medium text-[#06076A]">
            {receiverFac?.code || 'TUJUAN'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => donorFac?.id && onFocusFacility(donorFac.id)}
            className="min-h-[44px] flex-1 rounded-lg border border-[#DCE6FA] bg-[#FDFEFE] px-3 py-2 text-left transition-colors hover:border-[#93C5FD] hover:bg-[#EFF4FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3]"
            title={item.donor?.name}
          >
            <span className="block text-[11px] font-normal text-[#64748B]">Asal</span>
            <span className="whitespace-nowrap text-xs font-semibold text-[#06076A]">
              {item.donor?.name?.replace('Puskesmas ', '')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => receiverFac?.id && onFocusFacility(receiverFac.id)}
            className="min-h-[44px] flex-1 rounded-lg border border-[#002CF3] bg-[#002CF3] px-3 py-2 text-left text-white transition-colors hover:border-[#06076A] hover:bg-[#06076A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3] focus-visible:ring-offset-1"
            title={item.receiver?.name}
          >
            <span className="block text-[11px] font-normal text-[#DBEAFE]">Tujuan</span>
            <span className="whitespace-nowrap text-xs font-semibold text-white">
              {item.receiver?.name?.replace('Puskesmas ', '')}
            </span>
          </button>
        </div>

        <div className="flex items-center justify-between border-t border-[#DCE6FA] pt-3 text-xs">
          <div>
            <div className="text-[11px] text-[#64748B]">Jarak tempuh</div>
            <div className="font-mono text-sm font-medium tabular-nums text-[#06076A]">
              {item.request?.distance_km ?? '-'} km
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#64748B]">Estimasi</div>
            <div className="font-mono text-sm font-medium tabular-nums text-[#06076A]">
              ~{item.request?.estimated_minutes ?? '-'} mnt
            </div>
          </div>
        </div>
      </div>

      {/* 4-Step Delivery Timeline */}
      <div className="flex flex-col justify-between gap-4 md:col-span-7">
        <ol className="flex flex-col gap-2.5">
          {steps.map((step) => (
            <li key={step.label} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full border',
                    step.current
                      ? 'border-[#002CF3] bg-[#002CF3] text-white'
                      : step.done
                        ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                        : 'border-[#DCE6FA] bg-[#FDFEFE] text-[#94A3B8]',
                  )}
                >
                  <span
                    className={cn(
                      'size-1.5 rounded-full',
                      step.current
                        ? 'bg-white'
                        : step.done
                          ? 'bg-[#0F766E]'
                          : 'bg-[#CBD5E1]',
                    )}
                  />
                </span>
                <span
                  className={cn(
                    'truncate',
                    step.current
                      ? 'font-semibold text-[#06076A]'
                      : step.done
                        ? 'font-medium text-[#06076A]'
                        : 'text-[#64748B]',
                  )}
                >
                  {step.label}
                </span>
              </div>
              <span className="max-w-[160px] truncate font-mono text-[11px] tabular-nums text-[#64748B]">
                {step.detail}
              </span>
            </li>
          ))}
        </ol>

        <div className="flex flex-col gap-2 rounded-xl border border-[#DCE6FA] bg-[#F8FAFE] px-3 py-2.5">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-[#504B66]">Progres pengiriman</span>
            <span className="font-mono font-semibold tabular-nums text-[#06076A]">
              {progressPct}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#DCE6FA]">
            <div
              className="h-full rounded-full bg-[#002CF3] transition-[width] duration-200 ease-out"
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
      toast.success('Status diperbarui menjadi Dalam Perjalanan')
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
    <div className="flex flex-col gap-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-[#06076A] sm:text-[28px]">
            Manifest Pengantaran Aktif
          </h1>
          <p className="mt-1 text-sm text-[#504B66]">
            Pastikan syarat suhu Cold Chain 2-8C terpenuhi dan tukar token 6-digit dengan Apoteker
            penerima saat tiba di tujuan.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-[#DCE6FA] bg-[#FDFEFE] px-3.5 py-2 text-xs font-medium text-[#504B66]">
          <span className="font-mono font-semibold tabular-nums text-[#06076A]">
            {activeDeliveries.length}
          </span>
          <span>Tugas aktif</span>
          <span aria-hidden="true">&middot;</span>
          <span className="font-mono font-semibold tabular-nums text-[#0F766E]">
            {completedDeliveries.length}
          </span>
          <span>Selesai</span>
        </span>
      </div>

      {/* Top 3 Stat Cards */}
      <section aria-label="Ringkasan statistik kurir" className="grid gap-4 sm:grid-cols-3">
        <Card className="rounded-2xl border-[#DCE6FA] border-l-[3px] border-l-[#002CF3] bg-[#FDFEFE] shadow-xs">
          <CardContent className="flex flex-col gap-2.5 p-5">
            <span className="text-xs font-medium text-[#504B66]">Total manifest</span>
            <div className="font-heading text-[28px] font-medium leading-none tabular-nums tracking-[-0.02em] text-[#06076A]">
              {allDeliveries.length}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="inline-flex items-center rounded-md border border-[#BFDBFE] bg-[#EFF4FF] px-2 py-0.5 font-mono font-medium tabular-nums text-[#002CF3]">
                {activeDeliveries.length} berjalan
              </span>
              <span>{completedDeliveries.length} terkirim</span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
          <CardContent className="flex flex-col gap-2.5 p-5">
            <span className="text-xs font-medium text-[#504B66]">Muatan Cold Chain</span>
            <div
              className={cn(
                'font-heading text-[28px] font-medium leading-none tabular-nums tracking-[-0.02em]',
                coldChainActiveCount > 0 ? 'text-[#0284C7]' : 'text-[#06076A]',
              )}
            >
              {coldChainActiveCount}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="inline-flex items-center rounded-md border border-[#BAE6FD] bg-[#F0F9FF] px-2 py-0.5 font-medium text-[#0369A1]">
                Cool Box 2-8C
              </span>
              <span>Pengantaran aktif</span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
          <CardContent className="flex flex-col gap-2.5 p-5">
            <span className="text-xs font-medium text-[#504B66]">Jarak rute aktif</span>
            <div className="font-heading text-[28px] font-medium leading-none tabular-nums tracking-[-0.02em] text-[#06076A]">
              {totalActiveKm.toFixed(1)}
              <span className="ml-1 text-sm font-normal text-[#64748B]">km</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="inline-flex items-center rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2 py-0.5 font-mono font-medium tabular-nums text-[#504B66]">
                ~{totalActiveMinutes} menit
              </span>
              <span>Estimasi koridor</span>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Main Content Area: Empty State vs 12-Col Bento */}
      {activeDeliveries.length === 0 || !selectedDelivery ? (
        <Card className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
          <CardContent className="p-6">
            <EmptyState
              title="Tidak ada pengantaran aktif saat ini"
              description="Tugas baru akan muncul otomatis setelah Puskesmas donor menyetujui permintaan redistribusi."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column (Form/Action First for Field Couriers) */}
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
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
                        'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3]',
                        isCurrent
                          ? 'border-[#002CF3] bg-[#002CF3] font-semibold text-white'
                          : 'border-[#DCE6FA] bg-[#FDFEFE] text-[#504B66] hover:border-[#93C5FD] hover:bg-[#EFF4FF] hover:text-[#06076A]',
                      )}
                    >
                      <span className="font-mono">{item.request?.request_code}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{item.medicine?.generic_name}</span>
                    </button>
                  )
                })}
              </div>
            )}

            {/* Spotlight Card: Route Info + 4-Step Timeline + Primary CTA */}
            <Card className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-[#E8EFFC] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="font-heading text-base font-semibold text-[#06076A]">
                    Info Pengiriman
                  </CardTitle>
                  <span className="rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2.5 py-0.5 font-mono text-xs font-medium text-[#002CF3]">
                    {selectedDelivery.request?.request_code}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <WorkflowStatusBadge status={selectedDelivery.status} />
                  {selectedDelivery.requires_cold_chain && <ColdChainBadge />}
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-5 pt-5">
                <DeliveryRouteCard
                  item={selectedDelivery}
                  mapFacilities={mapFacilities}
                  onFocusFacility={setFocusedFacilityId}
                />

                <div>
                  {selectedDelivery.status === 'assigned' ? (
                    <Button
                      size="lg"
                      className="min-h-[48px] w-full rounded-full border-[#002CF3] bg-[#002CF3] font-medium text-white shadow-xs hover:border-[#06076A] hover:bg-[#06076A]"
                      disabled={pickupMutation.isPending}
                      onClick={() => pickupMutation.mutate(selectedDelivery.id)}
                    >
                      <Truck className="size-4" strokeWidth={1.5} aria-hidden="true" />
                      <span>
                        {pickupMutation.isPending
                          ? 'Memperbarui Status...'
                          : 'Ambil Paket & Mulai Pengiriman'}
                      </span>
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      className="min-h-[48px] w-full rounded-full border-[#002CF3] bg-[#002CF3] font-medium text-white shadow-xs hover:border-[#06076A] hover:bg-[#06076A]"
                      onClick={() => openHandoverModal(selectedDelivery)}
                    >
                      <CheckCircle2 className="size-4" strokeWidth={1.5} aria-hidden="true" />
                      <span>Input Token Serah Terima (6-Digit)</span>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Sub-Row: Package Details + Radial Manifest Completion Gauge */}
            <div className="grid gap-4 sm:grid-cols-12">
              <Card className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs sm:col-span-7">
                <CardHeader className="pb-2">
                  <CardTitle className="font-heading text-base font-semibold text-[#06076A]">
                    Detail Paket Obat
                  </CardTitle>
                  <CardDescription className="text-xs text-[#64748B]">
                    Verifikasi fisik kemasan, batch, dan kontak tujuan
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <div>
                    <div className="font-heading text-base font-semibold text-[#06076A]">
                      {selectedDelivery.medicine?.generic_name}{' '}
                      {selectedDelivery.medicine?.strength}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2 py-0.5 font-mono font-medium tabular-nums text-[#06076A]">
                        {selectedDelivery.request?.approved_qty ||
                          selectedDelivery.request?.requested_qty}{' '}
                        {selectedDelivery.medicine?.unit}
                      </span>
                      <span className="rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2 py-0.5 font-mono text-[#504B66]">
                        Batch {selectedDelivery.batch?.batch_number}
                      </span>
                      {selectedDelivery.batch?.expiry_date && (
                        <span className="rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2 py-0.5 font-mono text-[#504B66]">
                          Exp {formatDateID(selectedDelivery.batch.expiry_date)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-2.5 rounded-xl border border-[#DCE6FA] bg-[#F8FAFE] p-3 text-xs">
                    <div>
                      <div className="font-semibold text-[#06076A]">
                        Asal: {selectedDelivery.donor?.name}
                      </div>
                      <div className="text-[#504B66]">{selectedDelivery.donor?.address}</div>
                    </div>
                    <div className="border-t border-[#DCE6FA] pt-2.5">
                      <div className="flex items-center gap-1.5 font-semibold text-[#06076A]">
                        <MapPin
                          className="size-4 shrink-0 text-[#002CF3]"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <span>Tujuan: {selectedDelivery.receiver?.name}</span>
                      </div>
                      <div className="mt-0.5 text-[#504B66]">
                        {selectedDelivery.receiver?.address}
                      </div>
                      {selectedDelivery.receiver?.phone && (
                        <a
                          href={`tel:${selectedDelivery.receiver.phone.replace(/[^+\d]/g, '')}`}
                          className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 font-mono text-xs font-medium text-[#002CF3] hover:underline"
                        >
                          <Phone className="size-4" strokeWidth={1.5} aria-hidden="true" />
                          <span>{selectedDelivery.receiver.phone}</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {selectedDelivery.delivery_notes && (
                    <div className="rounded-xl border border-[#DCE6FA] bg-[#FDFEFE] px-3 py-2 text-xs text-[#504B66]">
                      <strong className="font-semibold text-[#06076A]">Instruksi:</strong>{' '}
                      {selectedDelivery.delivery_notes}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="flex flex-col justify-between rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs sm:col-span-5">
                <CardHeader className="pb-1">
                  <CardTitle className="font-heading text-base font-semibold text-[#06076A]">
                    Progres Manifest
                  </CardTitle>
                  <CardDescription className="text-xs text-[#64748B]">
                    Rasio pengantaran selesai hari ini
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

            {/* Additional Active Deliveries Queue */}
            {secondaryDeliveries.length > 0 && (
              <div className="flex flex-col gap-3">
                <h2 className="font-heading text-sm font-semibold text-[#06076A]">
                  Tugas aktif lainnya ({secondaryDeliveries.length})
                </h2>
                {secondaryDeliveries.map((item) => (
                  <Card
                    key={item.id}
                    className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs"
                  >
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-medium text-[#002CF3]">
                            {item.request?.request_code}
                          </span>
                          <WorkflowStatusBadge status={item.status} />
                          {item.requires_cold_chain && <ColdChainBadge />}
                        </div>
                        <div className="mt-1 font-heading text-sm font-semibold text-[#06076A]">
                          {item.medicine?.generic_name} {item.medicine?.strength} (
                          {item.request?.approved_qty || item.request?.requested_qty}{' '}
                          {item.medicine?.unit})
                        </div>
                        <div className="text-xs text-[#504B66]">
                          {item.donor?.name} &rarr; {item.receiver?.name}
                        </div>
                      </div>

                      {item.status === 'assigned' ? (
                        <Button
                          size="sm"
                          disabled={pickupMutation.isPending}
                          onClick={() => pickupMutation.mutate(item.id)}
                          className="min-h-[44px] rounded-full border-[#002CF3] bg-[#002CF3] px-4 font-medium text-white hover:border-[#06076A] hover:bg-[#06076A]"
                        >
                          <Truck className="size-4" strokeWidth={1.5} aria-hidden="true" />
                          <span>Ambil Paket &amp; Mulai Pengiriman</span>
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => openHandoverModal(item)}
                          className="min-h-[44px] rounded-full border-[#002CF3] bg-[#002CF3] px-4 font-medium text-white hover:border-[#06076A] hover:bg-[#06076A]"
                        >
                          <CheckCircle2 className="size-4" strokeWidth={1.5} aria-hidden="true" />
                          <span>Input Token Serah Terima (6-Digit)</span>
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Map Overview Panel */}
          <div className="lg:col-span-5">
            <Card className="flex h-full flex-col rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="font-heading text-base font-semibold text-[#06076A]">
                    Peta Rute Pengantaran
                  </CardTitle>
                  <CardDescription className="text-xs text-[#64748B]">
                    {selectedDelivery.donor?.name?.replace('Puskesmas ', '')} &rarr;{' '}
                    {selectedDelivery.receiver?.name?.replace('Puskesmas ', '')}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFocusedFacilityId(selectedDelivery.request?.donor_facility_id || null)
                    }
                    className={cn(
                      'min-h-[44px] rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3]',
                      focusedFacilityId === selectedDelivery.request?.donor_facility_id
                        ? 'border-[#002CF3] bg-[#002CF3] text-white'
                        : 'border-[#DCE6FA] bg-[#FDFEFE] text-[#504B66] hover:border-[#93C5FD] hover:bg-[#EFF4FF] hover:text-[#06076A]',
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
                      'min-h-[44px] rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3]',
                      !focusedFacilityId ||
                        focusedFacilityId === selectedDelivery.request?.receiver_facility_id
                        ? 'border-[#002CF3] bg-[#002CF3] text-white'
                        : 'border-[#DCE6FA] bg-[#FDFEFE] text-[#504B66] hover:border-[#93C5FD] hover:bg-[#EFF4FF] hover:text-[#06076A]',
                    )}
                  >
                    Tujuan
                  </button>
                </div>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col gap-3">
                {mapFacilities.length === 0 ? (
                  <Skeleton className="h-[300px] w-full rounded-xl lg:h-[520px]" />
                ) : (
                  <Suspense
                    fallback={<Skeleton className="h-[300px] w-full rounded-xl lg:h-[520px]" />}
                  >
                    <CommandCenterMap
                      facilities={mapFacilities}
                      activeRoutes={mapActiveRoutes}
                      selectedFacilityId={effectiveMapFacilityId}
                      onSelectFacility={setFocusedFacilityId}
                      containerClassName="h-[280px] rounded-xl sm:h-[340px] lg:h-[510px]"
                    />
                  </Suspense>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE6FA] bg-[#F8FAFE] px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#06076A]">
                    <Navigation
                      className="size-4 text-[#002CF3]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span>Koridor aktif: {selectedDelivery.request?.request_code}</span>
                  </span>
                  <span className="font-mono font-medium tabular-nums text-[#002CF3]">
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
              <div className="rounded-xl border border-[#DCE6FA] bg-[#F8FAFE] px-3.5 py-2.5 text-xs text-[#504B66]">
                <div className="flex items-center gap-1.5 font-semibold text-[#06076A]">
                  <KeyRound className="size-4 text-[#002CF3]" strokeWidth={1.5} aria-hidden="true" />
                  <span>Info Pengujian Simulasi Lokal</span>
                </div>
                <p className="mt-1">
                  Token milik Apoteker penerima untuk pengantaran ini:{' '}
                  <strong className="font-mono text-sm font-semibold tabular-nums text-[#002CF3]">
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
              inputClassName="font-mono text-lg tracking-widest border-[#DCE6FA] bg-[#F8FAFE] text-[#06076A] focus:border-[#2563EB] focus:bg-[#FDFEFE]"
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
                className="block text-sm font-medium text-[#06076A]"
              >
                Catatan Serah Terima (Opsional)
              </label>
              <textarea
                id="delivery-notes"
                rows={2}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Contoh: Diterima oleh petugas farmasi dalam kondisi segel utuh"
                className="w-full rounded-xl border border-[#DCE6FA] bg-[#F8FAFE] p-3 text-sm text-[#06076A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:bg-[#FDFEFE] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E8EFFC] pt-4">
              <Button
                variant="ghost"
                onClick={() => setHandoverTarget(null)}
                className="min-h-[44px] rounded-full text-[#504B66] hover:bg-[#F1F5FD] hover:text-[#06076A]"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={completeMutation.isPending}
                className="min-h-[44px] rounded-full border-[#002CF3] bg-[#002CF3] px-5 font-medium text-white hover:border-[#06076A] hover:bg-[#06076A]"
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
