import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowLeftRight,
  ArrowUpDown,
  Check,
  Lock,
  Plus,
  ScanLine,
  Search,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/StateView'
import { ColdChainBadge, NppBlockedBadge } from '@/components/ui/StatusBadge'
import { getApotekerTheme } from '@/lib/apotekerTheme'
import { inventoryService, masterDataService, USE_MOCK } from '@/lib/serviceAdapter'
import { cn, formatDateID } from '@/lib/utils'
import { useAuthStore } from '@/stores/useAuthStore'

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns,
  sortFns,
})

const createBatchSchema = z.object({
  medicine_id: z.string().min(1, 'Pilih jenis obat terlebih dahulu.'),
  batch_number: z
    .string()
    .trim()
    .min(3, 'Nomor batch minimal 3 karakter.')
    .max(32, 'Nomor batch maksimal 32 karakter.'),
  expiry_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Gunakan format tanggal YYYY-MM-DD.'),
  physical_qty: z.coerce
    .number({ message: 'Masukkan jumlah stok berupa angka.' })
    .int('Jumlah harus bilangan bulat.')
    .positive('Jumlah stok minimal 1.'),
  average_daily_usage: z.coerce
    .number({ message: 'Masukkan pemakaian harian berupa angka.' })
    .positive('Rata-rata pemakaian harian minimal 1.'),
})

const MEDIA_QUERY_LG = '(min-width: 1024px)'

function subscribeMedia(callback) {
  if (typeof window === 'undefined') return () => {}
  const mql = window.matchMedia(MEDIA_QUERY_LG)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

function getIsDesktopSnapshot() {
  if (typeof window === 'undefined') return true
  return window.matchMedia(MEDIA_QUERY_LG).matches
}

function useIsDesktop() {
  return useSyncExternalStore(subscribeMedia, getIsDesktopSnapshot, () => true)
}

const HEALTH_DOT_LABELS = {
  aman: 'Aman',
  surplus: 'Surplus',
  waspada: 'Waspada',
  kritis: 'Kritis',
}

function CleanHealthIndicator({ status, checkBgClass }) {
  const label = HEALTH_DOT_LABELS[status] || status
  const isHealthy = status === 'aman' || status === 'surplus'

  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#06076A]">
      {isHealthy ? (
        <span
          aria-hidden="true"
          className={cn('flex size-5 shrink-0 items-center justify-center rounded-full', checkBgClass)}
        >
          <Check className="size-3" strokeWidth={2} />
        </span>
      ) : status === 'waspada' ? (
        <span
          aria-hidden="true"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-100"
        >
          <span className="size-2 rounded-full bg-amber-600" />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-red-100"
        >
          <span className="size-2 rounded-full bg-status-critical" />
        </span>
      )}
      <span>{label}</span>
    </span>
  )
}

const FILTER_CHIPS = [
  { key: 'all', label: 'Semua' },
  { key: 'kritis', label: 'Kritis' },
  { key: 'expiring', label: 'ED <= 90h' },
  { key: 'donor_ready', label: 'Siap Donor' },
]

export function InventoryPage() {
  const user = useAuthStore((s) => s.user)
  const facility = useAuthStore((s) => s.facility)
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const isDesktop = useIsDesktop()
  const theme = getApotekerTheme(user)

  const globalFilter = searchParams.get('q') ?? ''
  const [healthFilter, setHealthFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)

  const setGlobalFilter = useCallback(
    (updaterOrValue) => {
      const nextVal =
        typeof updaterOrValue === 'function' ? updaterOrValue(globalFilter) : updaterOrValue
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
    [globalFilter, setSearchParams],
  )

  const batchesQuery = useQuery({
    queryKey: ['inventory-batches', user?.facility_id],
    queryFn: () => inventoryService.getBatches(user?.facility_id),
  })

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => masterDataService.getOverview(),
  })

  const createMutation = useMutation({
    mutationFn: (payload) => inventoryService.createBatch(payload, user),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['inventory-batches'] })
      queryClient.invalidateQueries({ queryKey: ['recommendations'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-map'] })
      toast.success(`Batch ${created.batch_number} berhasil dicatat ke kartu stok.`)
      setModalOpen(false)
      reset()
    },
    onError: (err) => {
      toast.error(err.message || 'Gagal menyimpan batch obat.')
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createBatchSchema),
    defaultValues: {
      medicine_id: '1',
      batch_number: '',
      expiry_date: '',
      physical_qty: '',
      average_daily_usage: '20',
    },
  })

  const allBatches = useMemo(() => batchesQuery.data ?? [], [batchesQuery.data])

  const filteredBatches = useMemo(() => {
    if (healthFilter === 'all') return allBatches
    if (healthFilter === 'donor_ready') return allBatches.filter((b) => b.doi > 14)
    if (healthFilter === 'expiring') return allBatches.filter((b) => b.days_left <= 90)
    return allBatches.filter((item) => item.health_status === healthFilter)
  }, [allBatches, healthFilter])

  const columns = useMemo(
    () => [
      {
        accessorFn: (row) => `${row.medicine?.generic_name} ${row.batch_number}`,
        id: 'obat_batch',
        header: 'Obat & nomor batch',
        cell: (info) => {
          const row = info.row.original
          return (
            <div className="flex flex-col gap-1">
              <div className="font-heading font-semibold text-[#06076A]">
                {row.medicine?.generic_name} {row.medicine?.strength}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2 py-0.5 font-mono text-xs font-medium text-[#504B66]">
                  {row.batch_number}
                </span>
                {row.input_source === 'ocr_verified' && (
                  <span
                    className={cn(
                      'rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium',
                      theme.pillBorder,
                      theme.pillBg,
                      theme.pillText,
                    )}
                  >
                    OCR Verified
                  </span>
                )}
              </div>
            </div>
          )
        },
      },
      {
        accessorKey: 'available_qty',
        header: 'Stok tersedia',
        cell: (info) => {
          const row = info.row.original
          return (
            <div className="flex flex-col gap-0.5 tabular-nums">
              <div className="font-mono text-sm font-medium text-[#06076A]">
                {row.available_qty.toLocaleString('id-ID')} {row.medicine?.unit}
              </div>
              {row.reserved_qty > 0 && (
                <div className="inline-flex items-center gap-1 text-xs font-medium text-status-warning">
                  <Lock className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Terkunci: {row.reserved_qty}</span>
                </div>
              )}
            </div>
          )
        },
      },
      {
        accessorKey: 'doi',
        header: 'ADU / kecukupan (DOI)',
        cell: (info) => {
          const row = info.row.original
          return (
            <div className="flex flex-col gap-0.5 tabular-nums">
              <div className="font-mono text-sm font-semibold text-[#06076A]">{row.doi} hari</div>
              <div className="text-xs text-[#64748B]">
                ADU: {row.average_daily_usage} {row.medicine?.unit}/hr
              </div>
            </div>
          )
        },
      },
      {
        accessorKey: 'days_left',
        header: 'Kedaluwarsa',
        cell: (info) => {
          const row = info.row.original
          return (
            <div className="flex flex-col gap-0.5 tabular-nums">
              <div className="text-sm font-medium text-[#06076A]">
                {formatDateID(row.expiry_date)}
              </div>
              <div className="font-mono text-xs text-[#64748B]">Sisa {row.days_left} hari</div>
            </div>
          )
        },
      },
      {
        accessorKey: 'health_status',
        header: 'Status & kepatuhan SOP',
        cell: (info) => {
          const row = info.row.original
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <CleanHealthIndicator
                status={row.health_status}
                checkBgClass={theme.statusCheckBg}
              />
              {row.medicine?.storage_condition === 'cold_chain_2_8c' && <ColdChainBadge />}
              {row.medicine?.regulatory_class === 'narkotika_psikotropika' && <NppBlockedBadge />}
            </div>
          )
        },
      },
      {
        id: 'aksi',
        header: 'Tindakan',
        enableSorting: false,
        cell: (info) => {
          const row = info.row.original
          const needsStock =
            (row.health_status === 'kritis' || row.health_status === 'waspada') &&
            row.medicine?.is_redistributable

          if (!needsStock) {
            return <span className="text-xs font-medium text-[#64748B]">Terpantau</span>
          }

          return (
            <Link
              to={`/apoteker/redistribusi?q=${encodeURIComponent(row.medicine?.generic_name || '')}`}
              className={cn(
                'inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-4 py-1.5 text-xs font-semibold transition-colors',
                theme.solidBtn,
              )}
            >
              <ArrowLeftRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Cari Donor</span>
            </Link>
          )
        },
      },
    ],
    [theme.pillBg, theme.pillBorder, theme.pillText, theme.solidBtn, theme.statusCheckBg],
  )

  const table = useTable({
    features,
    data: filteredBatches,
    columns,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
  })

  if (batchesQuery.isLoading) {
    return <TableSkeleton label="Memuat kartu stok berbasis batch..." />
  }

  if (batchesQuery.isError) {
    return (
      <ErrorState
        title="Gagal memuat inventaris gudang"
        onRetry={() => batchesQuery.refetch()}
      />
    )
  }

  const rows = table.getRowModel().rows
  const medicines = masterQuery.data?.medicines || []

  const criticalCount = allBatches.filter((b) => b.health_status === 'kritis').length
  const amanCount = allBatches.filter((b) => b.health_status === 'aman').length
  const surplusCount = allBatches.filter((b) => b.health_status === 'surplus').length
  const donorReadyCount = allBatches.filter((b) => b.doi > 14).length
  const expiringCount = allBatches.filter((b) => b.days_left <= 90).length

  const totalPhysicalUnits = allBatches.reduce((sum, b) => sum + (b.physical_qty || 0), 0)
  const reservedUnits = allBatches.reduce((sum, b) => sum + (b.reserved_qty || 0), 0)
  const healthyCount = amanCount + surplusCount
  const readinessPct = Math.round((healthyCount / Math.max(1, allBatches.length)) * 100)

  const hasFilter = Boolean(globalFilter.trim()) || healthFilter !== 'all'

  return (
    <div className="flex flex-col gap-6">
      {/* Header Ringkas */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2">
            <span
              className={cn(
                'inline-flex items-center rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-medium',
                theme.pillBorder,
                theme.pillBg,
                theme.pillText,
              )}
            >
              {USE_MOCK ? `[DATA SIMULASI] · ${theme.personaLabel}` : theme.personaLabel}
            </span>
          </div>
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.015em] text-[#06076A] sm:text-[28px]">
            Inventaris Batch
          </h1>
          <p className="mt-1 text-sm text-[#504B66]">
            {facility?.name} &middot; Pemantauan stok batch, kecukupan harian (DOI), dan kepatuhan
            SOP
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            asChild
            className={cn(
              'min-h-[44px] rounded-xl border-[#DCE6FA] bg-[#FDFEFE] px-4 text-xs font-semibold text-[#06076A] sm:text-sm',
              theme.outlineHover,
            )}
          >
            <Link to="/apoteker/ocr-scan">
              <ScanLine data-icon="inline-start" strokeWidth={1.5} aria-hidden="true" />
              <span>Scan OCR Kemasan</span>
            </Link>
          </Button>
          <Button
            onClick={() => setModalOpen(true)}
            className={cn('min-h-[44px] rounded-xl border px-5 text-xs font-semibold sm:text-sm', theme.solidBtn)}
          >
            <Plus data-icon="inline-start" strokeWidth={1.5} aria-hidden="true" />
            <span>Catat Batch Manual</span>
          </Button>
        </div>
      </div>

      {/* Baris 4 Kartu KPI Tenang dengan Highlight Persona Halus */}
      <section
        aria-label="Ringkasan indikator inventaris gudang"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* Kartu 1: Featured Persona Card */}
        <div
          className={cn(
            'flex flex-col justify-between rounded-2xl border p-5 shadow-card transition-colors',
            theme.featuredCard,
          )}
        >
          <div className="text-xs font-medium text-[#504B66]">Total Batch Aktif</div>
          <div className="my-2 font-heading text-[28px] font-medium leading-none tabular-nums text-[#06076A]">
            {allBatches.length}
          </div>
          <div className="flex items-center gap-2 text-xs text-[#504B66]">
            <span
              className={cn(
                'rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums',
                theme.pillBorder,
                theme.pillBg,
                theme.pillText,
              )}
            >
              {readinessPct}%
            </span>
            <span>
              Kesiapan edar ({healthyCount}/{allBatches.length} sehat)
            </span>
          </div>
        </div>

        {/* Kartu 2: Batch Kritis */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#DCE6FA] bg-[#FDFEFE] p-5 shadow-card">
          <div className="text-xs font-medium text-[#64748B]">Batch Kritis (DOI &le; 7h)</div>
          <div className="my-2 font-heading text-[28px] font-medium leading-none tabular-nums text-status-critical">
            {criticalCount}
          </div>
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <span
              className={cn(
                'rounded-md px-2 py-0.5 font-mono text-[11px] font-medium',
                criticalCount > 0 ? 'bg-red-50 text-status-critical' : 'bg-[#F6F8FC] text-[#504B66]',
              )}
            >
              {criticalCount > 0 ? 'Prioritas' : 'Terkendali'}
            </span>
            <span>Butuh pasokan segera</span>
          </div>
        </div>

        {/* Kartu 3: Siap Donor (> 14h) */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#DCE6FA] bg-[#FDFEFE] p-5 shadow-card">
          <div className="text-xs font-medium text-[#64748B]">Siap Donor (&gt; 14h)</div>
          <div className="my-2 font-heading text-[28px] font-medium leading-none tabular-nums text-[#06076A]">
            {donorReadyCount}
          </div>
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <span className="rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2 py-0.5 font-mono text-[11px] font-medium text-[#06076A]">
              Buffer &gt; 14h
            </span>
            <span>Aman lintas unit</span>
          </div>
        </div>

        {/* Kartu 4: Total Unit Fisik */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#DCE6FA] bg-[#FDFEFE] p-5 shadow-card">
          <div className="text-xs font-medium text-[#64748B]">Total Unit Fisik</div>
          <div className="my-2 font-heading text-[28px] font-medium leading-none tabular-nums text-[#06076A]">
            {totalPhysicalUnits.toLocaleString('id-ID')}
          </div>
          <div className="font-mono text-xs text-[#64748B] tabular-nums">
            {reservedUnits.toLocaleString('id-ID')} terkunci &middot; {expiringCount} ED &le; 90h
          </div>
        </div>
      </section>

      {/* Toolbar Filter & Search Satu Baris + Tabel Kartu Stok */}
      <section aria-label="Daftar kartu stok batch aktif" className="flex flex-col gap-4">
        <h2 className="sr-only">Kartu Stok Batch Aktif</h2>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#DCE6FA] bg-[#FDFEFE] p-4 shadow-card sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs font-medium text-[#504B66]">
              {rows.length} Batch Aktif
            </span>

            <div
              role="group"
              aria-label="Filter status batch cepat"
              className="inline-flex flex-wrap gap-1 rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] p-1"
            >
              {FILTER_CHIPS.map((chip) => {
                const isActive = healthFilter === chip.key
                return (
                  <button
                    key={chip.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setHealthFilter(chip.key)}
                    className={cn(
                      'min-h-[44px] rounded-lg px-3.5 text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-[#002CF3] font-semibold text-white'
                        : 'text-[#504B66] hover:bg-white hover:text-[#06076A]',
                    )}
                  >
                    {chip.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              aria-hidden="true"
              strokeWidth={1.5}
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#64748B]"
            />
            <input
              id="inv-search"
              type="search"
              aria-label="Cari Nama Obat atau Nomor Batch"
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder="Cari obat atau batch"
              className={cn(
                'min-h-[44px] w-full rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] pl-10 pr-4 text-xs text-[#06076A] placeholder:text-[#64748B] sm:text-sm',
                theme.inputFocus,
              )}
            />
          </div>
        </div>

        {/* Kartu Tabel Utama */}
        <div className="overflow-hidden rounded-2xl border border-[#DCE6FA] bg-[#FDFEFE] shadow-card">
          {rows.length === 0 ? (
            <div className="p-6">
              {hasFilter ? (
                <EmptyState
                  title="Tidak ada batch obat ditemukan"
                  description="Sesuaikan kata kunci pencarian atau pilih status lain untuk menampilkan data."
                  actionLabel="Reset Filter"
                  onAction={() => {
                    setGlobalFilter('')
                    setHealthFilter('all')
                  }}
                />
              ) : (
                <EmptyState
                  title="Belum ada batch obat di gudang ini"
                  description="Catat penerimaan stok pertama secara manual atau melalui fitur Scan OCR Kemasan."
                  actionLabel="Catat Batch Pertama"
                  onAction={() => setModalOpen(true)}
                />
              )}
            </div>
          ) : isDesktop ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">
                  Daftar kartu stok batch aktif gudang farmasi Puskesmas beserta DOI dan kepatuhan
                  SOP
                </caption>
                <thead>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id} className="border-b border-[#DCE6FA] bg-[#F6F8FC]">
                      {headerGroup.headers.map((header) => {
                        const canSort = header.column.getCanSort()
                        const sorted = header.column.getIsSorted()
                        const ariaSort = canSort
                          ? sorted === 'asc'
                            ? 'ascending'
                            : sorted === 'desc'
                              ? 'descending'
                              : 'none'
                          : undefined
                        return (
                          <th
                            key={header.id}
                            scope="col"
                            aria-sort={ariaSort}
                            className="px-5 py-3 text-xs font-medium text-[#64748B]"
                          >
                            {canSort ? (
                              <button
                                type="button"
                                onClick={header.column.getToggleSortingHandler()}
                                className="inline-flex min-h-[44px] items-center gap-1.5 text-left text-xs font-medium text-[#64748B] transition-colors hover:text-[#06076A]"
                              >
                                <table.FlexRender header={header} />
                                <ArrowUpDown className="size-4" strokeWidth={1.5} aria-hidden="true" />
                              </button>
                            ) : (
                              <span className="inline-flex min-h-[44px] items-center">
                                <table.FlexRender header={header} />
                              </span>
                            )}
                          </th>
                        )
                      })}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-[#E8EEF9]">
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className={cn(
                        'border-l-2 border-l-transparent transition-colors',
                        theme.rowHover,
                      )}
                    >
                      {row.getAllCells().map((cell) => (
                        <td key={cell.id} className="px-5 py-4 align-middle">
                          <table.FlexRender cell={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
              {rows.map((row) => {
                const batch = row.original
                const needsStock =
                  (batch.health_status === 'kritis' || batch.health_status === 'waspada') &&
                  batch.medicine?.is_redistributable

                return (
                  <article
                    key={row.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#DCE6FA] bg-[#FDFEFE] p-4"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-heading text-base font-semibold text-[#06076A]">
                            {batch.medicine?.generic_name} {batch.medicine?.strength}
                          </h3>
                          <span className="mt-1 inline-block rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2 py-0.5 font-mono text-xs font-medium text-[#504B66]">
                            {batch.batch_number}
                          </span>
                        </div>
                        <CleanHealthIndicator
                          status={batch.health_status}
                          checkBgClass={theme.statusCheckBg}
                        />
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {batch.input_source === 'ocr_verified' && (
                          <span
                            className={cn(
                              'rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium',
                              theme.pillBorder,
                              theme.pillBg,
                              theme.pillText,
                            )}
                          >
                            OCR Verified
                          </span>
                        )}
                        {batch.medicine?.storage_condition === 'cold_chain_2_8c' && (
                          <ColdChainBadge />
                        )}
                        {batch.medicine?.regulatory_class === 'narkotika_psikotropika' && (
                          <NppBlockedBadge />
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#DCE6FA]/70 bg-[#F6F8FC] p-3 text-xs">
                        <div>
                          <div className="text-[#64748B]">Stok Tersedia</div>
                          <div className="font-mono font-semibold text-[#06076A]">
                            {batch.available_qty.toLocaleString('id-ID')} {batch.medicine?.unit}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#64748B]">Kecukupan (DOI)</div>
                          <div className="font-mono font-semibold text-[#06076A]">
                            {batch.doi} hari (ADU {batch.average_daily_usage})
                          </div>
                        </div>
                        <div>
                          <div className="text-[#64748B]">Kedaluwarsa</div>
                          <div className="font-mono font-medium text-[#06076A]">
                            {formatDateID(batch.expiry_date)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#64748B]">Sisa Umur Simpan</div>
                          <div className="font-mono font-medium text-[#06076A]">
                            {batch.days_left} hari
                          </div>
                        </div>
                      </div>
                    </div>

                    {needsStock && (
                      <Link
                        to={`/apoteker/redistribusi?q=${encodeURIComponent(batch.medicine?.generic_name || '')}`}
                        className={cn(
                          'inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-semibold transition-colors',
                          theme.solidBtn,
                        )}
                      >
                        <ArrowLeftRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>Cari Donor</span>
                      </Link>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Catat Penerimaan Batch Obat Baru"
        description="Masukkan identitas batch sesuai fisik kemasan atau gunakan fitur Scan OCR untuk ekstraksi otomatis"
      >
        <form
          onSubmit={handleSubmit((values) =>
            createMutation.mutate({ ...values, input_source: 'manual' }),
          )}
          noValidate
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="batch-med" className="block text-sm font-medium text-[#06076A]">
              Master Obat
            </label>
            <select
              id="batch-med"
              {...register('medicine_id')}
              className={cn(
                'min-h-[44px] w-full rounded-xl border border-[#DCE6FA] bg-[#FDFEFE] px-3 text-sm text-[#06076A]',
                theme.inputFocus,
              )}
            >
              {medicines.map((med) => (
                <option key={med.id} value={med.id}>
                  {med.generic_name} {med.strength} ({med.unit})
                </option>
              ))}
            </select>
            {errors.medicine_id && (
              <p role="alert" className="text-xs font-medium text-status-critical">
                {errors.medicine_id.message}
              </p>
            )}
          </div>

          <FormField
            id="batch-number"
            label="Nomor Batch"
            placeholder="B2026-AMX9"
            inputClassName="font-mono"
            error={errors.batch_number?.message}
            {...register('batch_number')}
          />

          <FormField
            id="batch-expiry"
            type="date"
            label="Tanggal Kedaluwarsa (EXP)"
            error={errors.expiry_date?.message}
            {...register('expiry_date')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="batch-qty"
              type="number"
              label="Jumlah Masuk"
              placeholder="500"
              error={errors.physical_qty?.message}
              {...register('physical_qty')}
            />
            <FormField
              id="batch-adu"
              type="number"
              label="Rata-rata Pemakaian / Hari (ADU)"
              placeholder="25"
              error={errors.average_daily_usage?.message}
              {...register('average_daily_usage')}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#DCE6FA]/70 pt-4">
            <Button
              variant="outline"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] rounded-xl border-[#DCE6FA] px-4 text-[#06076A] hover:bg-[#F6F8FC]"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className={cn('min-h-[44px] rounded-xl border px-5 font-semibold', theme.solidBtn)}
            >
              {createMutation.isPending ? 'Menyimpan...' : 'Simpan ke Inventaris'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
