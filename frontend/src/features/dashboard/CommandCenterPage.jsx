import { Search } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PillSelect } from '@/components/ui/PillSelect'
import { DashboardSkeleton, EmptyState, ErrorState, LoadingState } from '@/components/ui/StateView'
import { StockStatusBadge, WorkflowStatusBadge } from '@/components/ui/StatusBadge'
import {
  Tooltip as UiTooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { dashboardService, USE_MOCK } from '@/lib/serviceAdapter'
import { cn, STATUS_META } from '@/lib/utils'
import { useAuthStore } from '@/stores/useAuthStore'

const CommandCenterMap = lazy(() => import('./CommandCenterMap'))

const CHART_SCOPE_OPTIONS = [
  { id: 'semua', label: 'Profil DOI' },
  { id: 'sehat', label: 'Aman & Surplus' },
  { id: 'rawan', label: 'Kritis & Waspada' },
]

/**
 * Extract concise honorific + first name for operational recap line without truncation noise.
 */
function formatShortDoctorName(fullName = '') {
  const withoutDegree = fullName.split(',')[0].trim()
  const parts = withoutDegree.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'Dokter'
  if (/^(dr\.|Apt\.)$/i.test(parts[0]) && parts.length >= 2) {
    return `${parts[0]} ${parts[1]}`
  }
  return parts[0]
}

/**
 * Light clinical tooltip for grouped facility BarChart.
 */
function ClinicalTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-[#DCE6FA] bg-[#FDFEFE] px-3.5 py-2.5 text-xs text-[#06076A] shadow-[0_8px_24px_rgba(6,7,106,0.08)]">
      <div className="mb-1.5 font-heading font-semibold text-[#06076A]">Puskesmas {label}</div>
      <div className="flex flex-col gap-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[#504B66]">
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ backgroundColor: entry.color || '#002CF3' }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-semibold tabular-nums text-[#06076A]">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function CommandCenterPage() {
  const user = useAuthStore((s) => s.user)
  const [searchParams] = useSearchParams()
  const facParam = Number(searchParams.get('fac')) || null
  const [selectedFacilityId, setSelectedFacilityId] = useState(null)
  const [chartScope, setChartScope] = useState('semua')
  const [tableSearch, setTableSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary', user?.id],
    queryFn: () => dashboardService.getSummary(user),
  })

  const mapQuery = useQuery({
    queryKey: ['dashboard-map'],
    queryFn: () => dashboardService.getMapData(),
  })

  const facilities = useMemo(
    () => mapQuery.data?.facilities ?? [],
    [mapQuery.data?.facilities],
  )
  const activeRoutes = mapQuery.data?.activeRoutes || []

  const allBatches = useMemo(
    () => facilities.flatMap((fac) => fac.batches || []),
    [facilities],
  )

  const filteredFacilities = useMemo(() => {
    return facilities.filter((fac) => {
      const matchSearch =
        !tableSearch.trim() ||
        fac.name.toLowerCase().includes(tableSearch.toLowerCase()) ||
        fac.district.toLowerCase().includes(tableSearch.toLowerCase()) ||
        fac.code.toLowerCase().includes(tableSearch.toLowerCase())
      const matchStatus = statusFilter === 'all' || fac.overall_status === statusFilter
      return matchSearch && matchStatus
    })
  }, [facilities, tableSearch, statusFilter])

  const chartSeriesData = useMemo(() => {
    return facilities.map((fac) => {
      const batches = fac.batches || []
      const shortName = fac.name.replace('Puskesmas ', '').replace(' Kulon', '')
      const amanCount = batches.filter((b) => b.health_status === 'aman').length
      const surplusCount = fac.surplus_count || 0
      const avgDoi = batches.length
        ? Math.round(
          batches.reduce((sum, b) => sum + Math.min(b.doi || 0, 120), 0) / batches.length,
        )
        : 0

      return {
        facilityId: fac.id,
        name: shortName,
        totalBatches: batches.length,
        avgDoi,
        lowestDoi: fac.lowest_doi,
        amanCount,
        surplusCount,
        criticalCount: fac.critical_count,
        warningCount: fac.warning_count,
      }
    })
  }, [facilities])

  if (summaryQuery.isLoading || mapQuery.isLoading) {
    return <DashboardSkeleton label="Memuat peta sebaran stok dan status Puskesmas..." />
  }

  if (summaryQuery.isError || mapQuery.isError) {
    return (
      <ErrorState
        title="Gagal memuat data Command Center"
        onRetry={() => {
          summaryQuery.refetch()
          mapQuery.refetch()
        }}
      />
    )
  }

  const summary = summaryQuery.data
  const activeFacId = selectedFacilityId ?? facParam
  const selectedFacility = facilities.find((f) => f.id === activeFacId) || facilities[0] || null

  const kritisCount = allBatches.filter((b) => b.health_status === 'kritis').length
  const waspadaCount = allBatches.filter((b) => b.health_status === 'waspada').length
  const amanCount = allBatches.filter((b) => b.health_status === 'aman').length
  const surplusCount = allBatches.filter((b) => b.health_status === 'surplus').length
  const totalBatchBase = Math.max(1, allBatches.length || summary.totalBatches || 1)
  const healthyCount = amanCount + surplusCount
  const resilienceIndex = Math.round((healthyCount / totalBatchBase) * 100)

  const totalAvailableUnits = allBatches.reduce((sum, batch) => sum + (batch.available_qty || 0), 0)
  const avgNetworkDoi = allBatches.length
    ? Math.round(
      allBatches.reduce((sum, b) => sum + Math.min(b.doi || 0, 120), 0) / allBatches.length,
    )
    : 0

  const shortDoctorName = formatShortDoctorName(user?.name)
  const resilienceLabel =
    resilienceIndex >= 70
      ? 'Ketahanan Stabil Terkendali'
      : resilienceIndex >= 50
        ? 'Siaga Redistribusi Aktif'
        : 'Butuh Intervensi Donor'

  const resilienceSegments = [
    { key: 'aman', label: 'Aman', count: amanCount, barClass: 'bg-status-safe-accent' },
    { key: 'surplus', label: 'Surplus', count: surplusCount, barClass: 'bg-[#002CF3]' },
    { key: 'waspada', label: 'Waspada', count: waspadaCount, barClass: 'bg-status-warning-accent' },
    { key: 'kritis', label: 'Kritis', count: kritisCount, barClass: 'bg-status-critical-accent' },
  ].filter((seg) => seg.count > 0)

  const activeChartMeta =
    chartScope === 'semua'
      ? {
        primaryKey: 'avgDoi',
        primaryName: 'Rata-rata DOI (hr)',
        primaryColor: '#002CF3',
        secondaryKey: 'lowestDoi',
        secondaryName: 'DOI Terendah (hr)',
        secondaryColor: '#0F766E',
        kpiLabel: 'Rata-rata DOI Wilayah',
        kpiValue: `${avgNetworkDoi} hari`,
        unitHint: `${totalAvailableUnits.toLocaleString('id-ID')} unit stok aktif`,
      }
      : chartScope === 'sehat'
        ? {
          primaryKey: 'amanCount',
          primaryName: 'Batch Aman',
          primaryColor: '#0F766E',
          secondaryKey: 'surplusCount',
          secondaryName: 'Batch Surplus',
          secondaryColor: '#2563EB',
          kpiLabel: 'Total Batch Aman & Surplus',
          kpiValue: `${healthyCount} batch`,
          unitHint: `${resilienceIndex}% dari total batch terpantau`,
        }
        : {
          primaryKey: 'criticalCount',
          primaryName: 'Batch Kritis',
          primaryColor: '#DC2626',
          secondaryKey: 'warningCount',
          secondaryName: 'Batch Waspada',
          secondaryColor: '#D97706',
          kpiLabel: 'Total Batch Butuh Perhatian',
          kpiValue: `${kritisCount + waspadaCount} batch`,
          unitHint: `${summary.expiringSoonCount} batch ED <= 90 hari`,
        }

  return (
    <div className="flex flex-col gap-6">
      {/* Header Row: Title & Quiet Scope Meta */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.015em] text-[#06076A] sm:text-[28px]">
            Ikhtisar Ketahanan Obat Wilayah
          </h1>
          <p className="mt-1 text-sm text-[#504B66]">
            Pantauan ketimpangan stok antar-Puskesmas dan orkestrasi redistribusi horizontal
          </p>
        </div>

        <span className="font-mono text-xs text-[#64748B] tabular-nums">
          {USE_MOCK
            ? `[DATA SIMULASI] · ${summary.totalBatches} batch`
            : `${summary.totalBatches} batch aktif`}
        </span>
      </div>

      {/* Screen-reader live announcement when map/facility focus changes */}
      <p className="sr-only" role="status" aria-live="polite">
        {selectedFacility
          ? `Fokus fasilitas saat ini: ${selectedFacility.name}, status ${STATUS_META[selectedFacility.overall_status]?.label || selectedFacility.overall_status}, DOI terendah ${selectedFacility.lowest_doi} hari.`
          : ''}
      </p>

      {/* Band 1: Ringkasan Operasional (5 cols) + Grouped BarChart (7 cols) */}
      <section
        aria-label="Ringkasan operasional dan perbandingan ketahanan Puskesmas"
        className="grid gap-4 lg:grid-cols-12"
      >
        <Card className="flex min-w-0 flex-col justify-between rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] p-5 shadow-card sm:p-6 lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#DCE6FA]/70 pb-3">
              <h2 className="font-heading text-base font-semibold text-[#06076A]">
                Ringkasan Operasional
              </h2>
              <span className="text-xs font-medium text-[#64748B]">
                {shortDoctorName} &middot; {user?.title || 'Kepala Seksi Farmasi'}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#504B66]">
              Terdapat{' '}
              <strong className="font-semibold text-[#06076A]">
                {summary.criticalCount} batch kritis
              </strong>{' '}
              dan{' '}
              <strong className="font-semibold text-[#06076A]">
                {summary.activeRedistributions} redistribusi aktif
              </strong>{' '}
              dalam pantauan.
            </p>

            {/* Flat 2x2 Hairline Ledger Grid */}
            <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#DCE6FA] bg-[#DCE6FA]">
              <div className="bg-[#FDFEFE] p-4">
                <div className="text-xs font-medium text-[#64748B]">Batch Kritis</div>
                <div className="mt-1.5 font-heading text-[28px] font-medium leading-none tabular-nums text-status-critical">
                  {summary.criticalCount}
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-[#64748B]">DOI &le; 7 hari</div>
              </div>

              <div className="bg-[#FDFEFE] p-4">
                <div className="text-xs font-medium text-[#64748B]">Mendekati ED</div>
                <div className="mt-1.5 font-heading text-[28px] font-medium leading-none tabular-nums text-status-warning">
                  {summary.expiringSoonCount}
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-[#64748B]">
                  Kedaluwarsa &le; 90 hari
                </div>
              </div>

              <div className="bg-[#FDFEFE] p-4">
                <div className="text-xs font-medium text-[#64748B]">Unit Selamat</div>
                <div className="mt-1.5 font-heading text-[28px] font-medium leading-none tabular-nums text-status-safe">
                  {summary.completedSavedUnits.toLocaleString('id-ID')}
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-[#64748B]">Redistribusi selesai</div>
              </div>

              <div className="bg-[#FDFEFE] p-4">
                <div className="text-xs font-medium text-[#64748B]">Rata-rata DOI</div>
                <div className="mt-1.5 font-heading text-[28px] font-medium leading-none tabular-nums text-[#06076A]">
                  {avgNetworkDoi} hari
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-[#64748B]">
                  {totalAvailableUnits.toLocaleString('id-ID')} unit aktif
                </div>
              </div>
            </div>
          </div>

          {/* Single Proportional Resilience Bar */}
          <div
            aria-label={`Skor Ketahanan ${resilienceIndex} persen`}
            className="mt-5 border-t border-[#DCE6FA]/70 pt-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-semibold text-[#06076A]">Skor Ketahanan Wilayah</span>
                <span className="font-heading text-lg font-semibold tabular-nums text-[#002CF3]">
                  {resilienceIndex}%
                </span>
              </div>
              <span className="text-xs font-medium text-[#2563EB]">{resilienceLabel}</span>
            </div>

            <div className="mt-2.5 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-[#F1F5FD]">
              {resilienceSegments.map((seg) => (
                <div
                  key={seg.key}
                  style={{ width: `${(seg.count / totalBatchBase) * 100}%` }}
                  className={cn('h-full first:rounded-l-full last:rounded-r-full', seg.barClass)}
                  title={`${seg.label}: ${seg.count} batch`}
                />
              ))}
            </div>

            <p className="mt-2 font-mono text-[11px] text-[#64748B]">
              {healthyCount} dari {totalBatchBase} batch Aman/Surplus &middot; {kritisCount} Kritis
              &middot; {waspadaCount} Waspada
            </p>
          </div>
        </Card>

        {/* Right: Single Honest Grouped BarChart */}
        <Card className="flex min-w-0 flex-col justify-between rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] p-5 shadow-card sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle as="h2" className="text-base font-semibold text-[#06076A]">
                {activeChartMeta.kpiLabel}
              </CardTitle>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="font-heading text-[28px] font-medium leading-none tabular-nums text-[#06076A] sm:text-[32px]">
                  {activeChartMeta.kpiValue}
                </span>
                <span className="font-mono text-xs text-[#64748B]">{activeChartMeta.unitHint}</span>
              </div>
            </div>

            <div
              role="group"
              aria-label="Filter cakupan grafik ketahanan"
              className="grid w-full grid-cols-3 gap-1 rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] p-1 sm:inline-flex sm:w-auto"
            >
              {CHART_SCOPE_OPTIONS.map((opt) => {
                const isSelected = chartScope === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setChartScope(opt.id)}
                    aria-pressed={isSelected}
                    className={cn(
                      'flex min-h-[44px] items-center justify-center rounded-lg px-2 py-1.5 text-center text-[11px] font-medium leading-tight transition-colors sm:whitespace-nowrap sm:px-3.5 sm:text-xs',
                      isSelected
                        ? 'bg-[#002CF3] font-semibold text-white'
                        : 'text-[#504B66] hover:bg-white hover:text-[#06076A]',
                    )}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          <ul className="sr-only" aria-label={`Data grafik ${activeChartMeta.kpiLabel}`}>
            {chartSeriesData.map((row) => (
              <li key={row.name}>
                Puskesmas {row.name}: {activeChartMeta.primaryName} {row[activeChartMeta.primaryKey]},{' '}
                {activeChartMeta.secondaryName} {row[activeChartMeta.secondaryKey]}.
              </li>
            ))}
          </ul>

          <div aria-hidden="true" className="mt-4 h-60 w-full min-w-0 overflow-hidden sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartSeriesData}
                accessibilityLayer={false}
                margin={{ top: 10, right: 12, left: -16, bottom: 2 }}
              >
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  interval={0}
                  padding={{ left: 6, right: 6 }}
                  tick={{ fill: '#64748B', fontSize: 11, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={<ClinicalTooltip />}
                  cursor={{ fill: 'rgba(239, 244, 255, 0.7)' }}
                />
                <Bar
                  dataKey={activeChartMeta.primaryKey}
                  name={activeChartMeta.primaryName}
                  fill={activeChartMeta.primaryColor}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={false}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    if (entry?.facilityId) setSelectedFacilityId(entry.facilityId)
                  }}
                />
                <Bar
                  dataKey={activeChartMeta.secondaryKey}
                  name={activeChartMeta.secondaryName}
                  fill={activeChartMeta.secondaryColor}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={false}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    if (entry?.facilityId) setSelectedFacilityId(entry.facilityId)
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE6FA]/70 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#06076A]">
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: activeChartMeta.primaryColor }}
                />
                <span>{activeChartMeta.primaryName}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#06076A]">
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: activeChartMeta.secondaryColor }}
                />
                <span>{activeChartMeta.secondaryName}</span>
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#64748B]">
              Sumber: dashboardService
            </span>
          </div>
        </Card>
      </section>

      {/* Band 2: Pantauan Unit Puskesmas (8 cols) & Sinyal Redistribusi Aktif (4 cols) */}
      <section
        aria-label="Pantauan unit Puskesmas dan sinyal redistribusi aktif"
        className="grid gap-4 lg:grid-cols-12"
      >
        <Card className="flex min-w-0 flex-col justify-between rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] p-5 shadow-card lg:col-span-8">
          <div className="flex items-center justify-between gap-2 pb-4">
            <div>
              <CardTitle as="h2" className="text-base font-semibold text-[#06076A]">
                Pantauan Unit Puskesmas
              </CardTitle>
              <CardDescription className="text-xs text-[#504B66]">
                Pilih unit untuk memusatkan peta sebaran koordinat
              </CardDescription>
            </div>
            <span className="shrink-0 font-mono text-xs font-medium text-[#64748B]">
              {facilities.length} Unit
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {facilities.map((fac) => {
              const isSelected = selectedFacility?.id === fac.id
              const shortName = fac.name.replace('Puskesmas ', '')
              const codeBadge = fac.code.split('-')[1] || fac.code.slice(0, 3)
              const statusMeta = STATUS_META[fac.overall_status] || STATUS_META.aman

              return (
                <button
                  key={fac.id}
                  type="button"
                  onClick={() => setSelectedFacilityId(fac.id)}
                  aria-pressed={isSelected}
                  aria-label={`Fokus watchlist Puskesmas ${shortName}`}
                  className={cn(
                    'flex min-h-[60px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors',
                    isSelected
                      ? 'border-[#2563EB] border-l-[3px] border-l-[#002CF3] bg-[#EFF4FF] text-[#06076A]'
                      : 'border-[#DCE6FA] bg-[#F6F8FC] text-[#06076A] hover:border-[#93C5FD] hover:bg-[#EFF4FF]/60',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-lg border font-mono text-[11px] font-semibold',
                        isSelected
                          ? 'border-[#002CF3] bg-[#002CF3] text-white'
                          : 'border-[#DCE6FA] bg-[#FDFEFE] text-[#06076A]',
                      )}
                    >
                      {codeBadge}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-heading text-xs font-semibold text-[#06076A] sm:text-sm">
                        {shortName}
                      </div>
                      <div className="flex items-center gap-1.5 whitespace-nowrap font-mono text-[11px]">
                        <span className={cn('font-semibold', statusMeta.textClass)}>
                          {statusMeta.label}
                        </span>
                        <span className="text-[#94A3B8]" aria-hidden="true">
                          &middot;
                        </span>
                        <span className="tabular-nums text-[#504B66]">
                          DOI {fac.lowest_doi} hr
                        </span>
                      </div>
                    </div>
                  </div>

                  {isSelected ? (
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-[#002CF3]">
                      Fokus
                    </span>
                  ) : (
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#64748B]">
                      {fac.critical_count} kritis &middot; {fac.surplus_count} surplus
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </Card>

        <Card className="flex min-w-0 flex-col justify-between rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] p-5 shadow-card lg:col-span-4">
          <div className="flex flex-col gap-3">
            <div>
              <CardTitle as="h2" className="text-base font-semibold text-[#06076A]">
                Sinyal Redistribusi Aktif
              </CardTitle>
              <CardDescription className="text-xs text-[#504B66]">
                {activeRoutes.length} transfer aktif dalam pantauan
              </CardDescription>
            </div>

            {activeRoutes.length === 0 ? (
              <p className="rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] p-4 text-xs text-[#504B66]">
                Belum ada transaksi redistribusi berjalan.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {activeRoutes.slice(0, 3).map((route) => (
                  <li key={route.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFacilityId(route.receiver?.id || route.donor?.id || null)
                      }
                      className="flex min-h-[52px] w-full flex-col gap-1.5 rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] px-3.5 py-2.5 text-left text-xs transition-colors hover:border-[#93C5FD] hover:bg-[#EFF4FF]/70"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="truncate font-semibold text-[#06076A]">
                          {route.medicine?.generic_name}
                        </span>
                        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#002CF3]">
                          {route.approved_qty || route.requested_qty} {route.medicine?.unit}
                        </span>
                      </div>
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="truncate text-xs text-[#504B66]">
                          {route.donor?.name.replace('Puskesmas ', '')} &rarr;{' '}
                          {route.receiver?.name.replace('Puskesmas ', '')}
                        </span>
                        <WorkflowStatusBadge status={route.status} />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            to="/dinkes/audit-logs"
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] px-4 py-2 text-xs font-semibold text-[#06076A] transition-colors hover:border-[#2563EB] hover:bg-[#EFF4FF] hover:text-[#002CF3]"
          >
            Buka Audit Trail
          </Link>
        </Card>
      </section>

      {/* Band 3: Leaflet Map & Responsive Facility Table / Mobile Cards */}
      <section
        aria-label="Peta sebaran dan detail ketahanan Puskesmas"
        className="grid gap-4 xl:grid-cols-12"
      >
        <h2 className="sr-only">Peta Sebaran dan Tabel Status Puskesmas</h2>

        <Card className="min-w-0 rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-card xl:col-span-6">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base font-semibold text-[#06076A]">
                Peta Sebaran Fasilitas &amp; Rute Aktif
              </CardTitle>
              <CardDescription className="text-xs text-[#504B66]">
                Koordinat Puskesmas dan koridor redistribusi aktif
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#504B66]">
              {Object.entries(STATUS_META).map(([key, meta]) => (
                <span key={key} className="inline-flex items-center gap-1.5 font-medium text-[#06076A]">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full"
                    style={{ backgroundColor: meta.hex }}
                  />
                  <span>{meta.label}</span>
                </span>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {facilities.length === 0 ? (
              <EmptyState
                title="Belum ada fasilitas terdaftar"
                description="Tambahkan master data Puskesmas untuk menampilkan koordinat sebaran stok."
              />
            ) : (
              <Suspense fallback={<LoadingState label="Menyiapkan modul peta Leaflet..." />}>
                <CommandCenterMap
                  facilities={facilities}
                  activeRoutes={activeRoutes}
                  selectedFacilityId={selectedFacility?.id}
                  onSelectFacility={setSelectedFacilityId}
                  containerClassName="h-[340px] rounded-xl sm:h-[400px]"
                />
              </Suspense>
            )}
          </CardContent>
        </Card>

        <Card className="flex min-w-0 flex-col rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-card xl:col-span-6">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 border-b border-[#DCE6FA]/70 pb-4">
            <div>
              <CardTitle className="text-base font-semibold text-[#06076A]">
                Status Ketahanan per Puskesmas
              </CardTitle>
              <CardDescription className="text-xs text-[#504B66]">
                Klik baris faskes untuk memusatkan peta
              </CardDescription>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="relative min-w-0 flex-1 sm:flex-initial">
                <Search
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#64748B]"
                />
                <input
                  type="search"
                  aria-label="Cari Puskesmas atau kecamatan"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Cari Puskesmas"
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] pl-9 pr-4 text-xs text-[#06076A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 sm:w-44"
                />
              </div>
              <PillSelect
                aria-label="Filter status fasilitas"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border-[#DCE6FA] bg-[#F6F8FC] text-[#06076A] focus:border-[#2563EB]"
              >
                <option value="all">Semua Status</option>
                <option value="kritis">Kritis</option>
                <option value="waspada">Waspada</option>
                <option value="aman">Aman</option>
                <option value="surplus">Surplus</option>
              </PillSelect>
            </div>
          </CardHeader>

          <CardContent className="flex-1 p-0">
            {filteredFacilities.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="Tidak ada Puskesmas yang cocok"
                  description="Sesuaikan kata kunci pencarian atau filter status ketahanan fasilitas."
                  actionLabel="Reset Filter"
                  onAction={() => {
                    setTableSearch('')
                    setStatusFilter('all')
                  }}
                />
              </div>
            ) : (
              <>
                {/* Mobile Stacked Cards */}
                <div className="flex flex-col gap-3 p-4 sm:hidden">
                  {filteredFacilities.map((fac) => {
                    const isSelected = selectedFacility?.id === fac.id
                    const shortName = fac.name.replace('Puskesmas ', '')
                    return (
                      <div
                        key={fac.id}
                        className={cn(
                          'flex flex-col gap-3 rounded-xl border p-4 transition-colors',
                          isSelected
                            ? 'border-[#2563EB] border-l-[3px] border-l-[#002CF3] bg-[#EFF4FF]/80'
                            : 'border-[#DCE6FA] bg-[#F6F8FC]',
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] font-semibold text-[#002CF3]">
                              {fac.code}
                            </div>
                            <div className="truncate font-heading text-sm font-semibold text-[#06076A]">
                              {fac.name}
                            </div>
                            <div className="text-xs text-[#504B66]">{fac.district}</div>
                          </div>
                          <StockStatusBadge status={fac.overall_status} />
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-[#DCE6FA]/80 pt-3">
                          <span className="font-mono text-xs font-medium tabular-nums text-[#06076A]">
                            DOI Terendah: {fac.lowest_doi} hari
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedFacilityId(fac.id)}
                            aria-pressed={isSelected}
                            aria-label={`Pilih ${shortName}${isSelected ? ' (Terpilih)' : ''}`}
                            className={cn(
                              'inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg border px-4 text-xs font-semibold transition-colors',
                              isSelected
                                ? 'border-[#002CF3] bg-[#002CF3] text-white'
                                : 'border-[#DCE6FA] bg-[#FDFEFE] text-[#06076A] hover:border-[#2563EB] hover:bg-[#EFF4FF] hover:text-[#002CF3]',
                            )}
                          >
                            {isSelected ? 'Terpilih' : `Pilih ${shortName}`}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Desktop & Tablet Table (sm+) */}
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                    <caption className="sr-only">
                      Daftar ketahanan stok obat dan DOI terendah setiap Puskesmas
                    </caption>
                    <thead>
                      <tr className="border-b border-[#DCE6FA] bg-[#F6F8FC]">
                        <th
                          scope="col"
                          className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                        >
                          Kode unit
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                        >
                          Puskesmas
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                        >
                          DOI
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                        >
                          Status
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 text-right font-heading text-xs font-medium text-[#64748B]"
                        >
                          Fokus peta
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8EEF9]">
                      {filteredFacilities.map((fac) => {
                        const isSelected = selectedFacility?.id === fac.id
                        const shortName = fac.name.replace('Puskesmas ', '')
                        return (
                          <tr
                            key={fac.id}
                            className={cn(
                              'border-l-2 transition-colors duration-150',
                              isSelected
                                ? 'border-l-[#002CF3] bg-[#EFF4FF]/65'
                                : 'border-l-transparent hover:border-l-[#2563EB] hover:bg-[#F6F8FC]',
                            )}
                          >
                            <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#002CF3]">
                              {fac.code}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-[#06076A]">{fac.name}</div>
                              <div className="text-xs text-[#64748B]">{fac.district}</div>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs font-medium tabular-nums text-[#06076A]">
                              {fac.lowest_doi} hari
                            </td>
                            <td className="px-4 py-3.5">
                              <StockStatusBadge status={fac.overall_status} />
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <UiTooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedFacilityId(fac.id)}
                                    aria-pressed={isSelected}
                                    aria-label={`Pilih ${shortName}${isSelected ? ' (Terpilih)' : ''}`}
                                    className={cn(
                                      'inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg border px-3.5 text-xs font-semibold transition-colors',
                                      isSelected
                                        ? 'border-[#002CF3] bg-[#002CF3] text-white'
                                        : 'border-[#DCE6FA] bg-[#FDFEFE] text-[#06076A] hover:border-[#2563EB] hover:bg-[#EFF4FF] hover:text-[#002CF3]',
                                    )}
                                  >
                                    {isSelected ? 'Terpilih' : `Pilih ${shortName}`}
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  Pusatkan peta ke {fac.name} ({fac.critical_count} kritis,{' '}
                                  {fac.surplus_count} surplus)
                                </TooltipContent>
                              </UiTooltip>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
