import { ArrowUpDown, Download, Search } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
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
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Modal } from '@/components/ui/Modal'
import { PillSelect } from '@/components/ui/PillSelect'
import { ScrollArea } from '@/components/ui/scroll-area'
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/StateView'
import { auditService, USE_MOCK } from '@/lib/serviceAdapter'
import { formatDateTimeID } from '@/lib/utils'

const SM_QUERY = '(min-width: 640px)'

function subscribeSm(callback) {
  const mql = window.matchMedia(SM_QUERY)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

function getSmSnapshot() {
  return window.matchMedia(SM_QUERY).matches
}

const ROLE_TEXT = {
  admin_dinkes: 'Admin Dinkes',
  apoteker: 'Apoteker',
  kurir: 'Kurir',
}

const ENTITY_TEXT = {
  redistribution_requests: 'Redistribusi',
  deliveries: 'Pengiriman',
  inventory_batches: 'Inventaris Batch',
  medicine_batches: 'Batch Obat',
  users: 'Akun Petugas',
}

const ACTION_TEXT = {
  REDISTRIBUTION_REQUESTED: 'Pengajuan Redistribusi',
  REDISTRIBUTION_APPROVED: 'Redistribusi Disetujui',
  REDISTRIBUTION_REJECTED: 'Redistribusi Ditolak',
  REDISTRIBUTION_CANCELLED: 'Redistribusi Dibatalkan',
  DELIVERY_PICKED_UP: 'Pengiriman Diambil Kurir',
  DELIVERY_COMPLETED: 'Pengiriman Selesai',
  BATCH_OCR_VERIFIED_CREATED: 'Input Batch via OCR',
  BATCH_MANUAL_CREATED: 'Input Batch Manual',
  USER_CREATED: 'Akun Petugas Dibuat',
  USER_REACTIVATED: 'Akun Petugas Diaktifkan',
  USER_DEACTIVATED: 'Akun Petugas Dinonaktifkan',
  PROFILE_UPDATED: 'Profil Diperbarui',
}

function formatRoleLabel(role) {
  return ROLE_TEXT[role] || role
}

function formatEntityLabel(entityType) {
  return ENTITY_TEXT[entityType] || entityType
}

function formatActionLabel(action) {
  if (!action) return '-'
  if (ACTION_TEXT[action]) return ACTION_TEXT[action]
  return action
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return ''
  const raw = typeof value === 'object' ? JSON.stringify(value) : String(value)
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replaceAll('"', '""')}"`
  }
  return raw
}

function buildAuditSummary(log) {
  const actor = `${log.actor_name} (${formatRoleLabel(log.actor_role)})`
  const entity = `${formatEntityLabel(log.entity_type)} ${log.entity_id}`
  return `${formatActionLabel(log.action)} pada ${entity} oleh ${actor}`
}

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns,
  sortFns,
})

export function AuditLogsPage() {
  const isSmOrUp = useSyncExternalStore(subscribeSm, getSmSnapshot, () => true)
  const [searchParams, setSearchParams] = useSearchParams()
  const globalFilter = searchParams.get('q') ?? ''
  const [roleFilter, setRoleFilter] = useState('all')
  const [selectedLog, setSelectedLog] = useState(null)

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

  const logsQuery = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => auditService.getLogs(),
  })

  const allLogs = useMemo(() => logsQuery.data ?? [], [logsQuery.data])

  const filteredData = useMemo(() => {
    if (roleFilter === 'all') return allLogs
    return allLogs.filter((item) => item.actor_role === roleFilter)
  }, [allLogs, roleFilter])

  const columns = useMemo(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Waktu',
        cell: (info) => (
          <span className="font-mono text-xs text-slate-700">
            {formatDateTimeID(info.getValue())}
          </span>
        ),
      },
      {
        accessorKey: 'actor_name',
        header: 'Aktor',
        cell: (info) => (
          <div>
            <div className="font-medium text-slate-900">{info.getValue()}</div>
            <div className="text-xs text-slate-600">
              {formatRoleLabel(info.row.original.actor_role)}
            </div>
          </div>
        ),
      },
      {
        id: 'action',
        accessorFn: (row) => formatActionLabel(row.action),
        header: 'Aksi Tercatat',
        cell: (info) => (
          <span className="inline-block rounded-full border border-slate-200 bg-mist px-3 py-1 text-xs font-semibold text-ink">
            {info.getValue()}
          </span>
        ),
      },
      {
        accessorKey: 'entity_id',
        header: 'Referensi Entitas',
        cell: (info) => (
          <div>
            <div className="font-mono text-xs font-semibold text-[#16324F]">
              {info.getValue()}
            </div>
            <div className="text-xs text-slate-600">
              {formatEntityLabel(info.row.original.entity_type)}
            </div>
          </div>
        ),
      },
      {
        id: 'detail',
        header: 'Perubahan Data',
        enableSorting: false,
        cell: (info) => (
          <Button
            variant="outline"
            onClick={() => setSelectedLog(info.row.original)}
            className="min-h-[44px] rounded-full border-slate-200 bg-white px-4 text-xs font-semibold text-ink hover:border-blue-200/80 hover:bg-[#EFF6FF] hover:text-[#16324F]"
          >
            Lihat Diff
          </Button>
        ),
      },
    ],
    [],
  )

  const table = useTable({
    features,
    data: filteredData,
    columns,
    state: {
      globalFilter,
    },
    onGlobalFilterChange: setGlobalFilter,
  })

  if (logsQuery.isLoading) {
    return <TableSkeleton label="Memuat catatan Audit Trail permanen..." />
  }

  if (logsQuery.isError) {
    return <ErrorState title="Gagal memuat Audit Trail" onRetry={() => logsQuery.refetch()} />
  }

  const rows = table.getRowModel().rows
  const redistEvents = allLogs.filter((l) => l.action.includes('REDISTRIBUTION')).length
  const ocrEvents = allLogs.filter((l) => l.action.includes('OCR')).length
  const uniqueActors = new Set(allLogs.map((l) => l.actor_id)).size

  function handleExportCsv() {
    if (rows.length === 0) {
      toast.error('Tidak ada baris log aktif untuk diekspor.')
      return
    }
    const headers = [
      'timestamp',
      'action',
      'actor_name',
      'actor_role',
      'entity_type',
      'entity_id',
      'summary',
      'old_values',
      'new_values',
    ]
    const csvLines = [headers.join(',')]
    for (const row of rows) {
      const log = row.original
      const line = [
        log.created_at,
        log.action,
        log.actor_name,
        log.actor_role,
        log.entity_type,
        log.entity_id,
        buildAuditSummary(log),
        log.old_values ?? '',
        log.new_values ?? '',
      ].map(escapeCsvCell)
      csvLines.push(line.join(','))
    }

    const blob = new Blob([`\uFEFF${csvLines.join('\r\n')}`], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const todayIso = new Date().toISOString().slice(0, 10)
    link.href = url
    link.download = `palung-audit-trail-${todayIso}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    toast.success(`Berhasil mengekspor ${rows.length} catatan audit ke CSV.`)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">
            Audit Trail Explorer (Append-Only)
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Jejak permanen seluruh mutasi stok, persetujuan redistribusi, dan verifikasi kurir untuk
            akuntabilitas inspektorat.
          </p>
        </div>
        <span className="inline-flex items-center rounded-full border border-blue-200/80 bg-[#EFF6FF] px-3.5 py-2 font-mono text-xs font-semibold text-[#16324F]">
          {USE_MOCK ? '[DATA SIMULASI] · APPEND-ONLY' : 'APPEND-ONLY'}
        </span>
      </div>

      {/* Compact 4-Column Summary Strip */}
      <section aria-label="Ringkasan log audit">
        <h2 className="sr-only">Ringkasan Log Audit</h2>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-slate-200/80 bg-slate-200/70 shadow-card lg:grid-cols-4">
          <div className="bg-white p-4 sm:p-5">
            <div className="text-xs font-medium text-ink-muted">Total Log Tercatat</div>
            <div className="mt-1 font-heading text-2xl font-bold tabular-nums text-[#16324F] sm:text-3xl">
              {allLogs.length}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Jejak permanen tanpa opsi hapus</div>
          </div>

          <div className="bg-white p-4 sm:p-5">
            <div className="text-xs font-medium text-ink-muted">Aksi Redistribusi</div>
            <div className="mt-1 font-heading text-2xl font-bold tabular-nums text-brand-700 sm:text-3xl">
              {redistEvents}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Pengajuan, approval, dan tolak</div>
          </div>

          <div className="bg-white p-4 sm:p-5">
            <div className="text-xs font-medium text-ink-muted">Verifikasi OCR</div>
            <div className="mt-1 font-heading text-2xl font-bold tabular-nums text-status-safe sm:text-3xl">
              {ocrEvents}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Batch terverifikasi Apoteker</div>
          </div>

          <div className="bg-white p-4 sm:p-5">
            <div className="text-xs font-medium text-ink-muted">Aktor Aktif</div>
            <div className="mt-1 font-heading text-2xl font-bold tabular-nums text-[#1D4ED8] sm:text-3xl">
              {uniqueActors}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Pengguna tercatat lintas peran</div>
          </div>
        </div>
      </section>

      <Card className="overflow-hidden rounded-[24px]">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <CardTitle as="h2">Riwayat Mutasi &amp; Otorisasi</CardTitle>
            <CardDescription className="text-xs text-ink-muted">
              Menampilkan {rows.length} catatan audit terurut dari yang paling baru.
            </CardDescription>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:flex-initial">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
              />
              <input
                id="audit-search"
                type="search"
                aria-label="Cari Aktor, Aksi, atau Referensi"
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder="Cari aktor atau kode..."
                className="min-h-[44px] w-full rounded-full border border-slate-200 bg-[#F6F7F9] pl-9 pr-4 text-xs text-ink placeholder:text-ink-muted focus:border-[#16324F] focus:bg-white sm:w-56"
              />
            </div>

            <PillSelect
              id="audit-role"
              aria-label="Filter Role Aktor"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="all">Semua Role</option>
              <option value="admin_dinkes">Admin Dinkes</option>
              <option value="apoteker">Apoteker</option>
              <option value="kurir">Kurir</option>
            </PillSelect>

            <Button
              type="button"
              variant="outline"
              disabled={rows.length === 0}
              onClick={handleExportCsv}
              className="min-h-[44px] rounded-full border-[#C7D2FE] bg-[#EEF2FF] px-4 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Download data-icon="inline-start" aria-hidden="true" />
              <span>Ekspor CSV</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Tidak ada catatan audit yang cocok"
                description="Tidak ditemukan entri audit untuk kata kunci atau filter role saat ini."
                actionLabel="Reset Filter"
                onAction={() => {
                  setGlobalFilter('')
                  setRoleFilter('all')
                }}
              />
            </div>
          ) : !isSmOrUp ? (
            <div className="flex flex-col gap-2.5 p-4">
              {rows.map((row) => {
                const log = row.original
                return (
                  <article
                    key={row.id}
                    className="flex flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                        {formatActionLabel(log.action)}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted">
                        {formatDateTimeID(log.created_at)}
                      </span>
                    </div>

                    <div>
                      <div className="text-sm font-semibold text-ink">{log.actor_name}</div>
                      <div className="text-xs text-ink-muted">
                        {formatRoleLabel(log.actor_role)} &middot;{' '}
                        {formatEntityLabel(log.entity_type)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
                      <span className="font-mono text-xs font-semibold text-[#16324F]">
                        {log.entity_id}
                      </span>
                      <Button
                        variant="outline"
                        onClick={() => setSelectedLog(log)}
                        className="min-h-[44px] rounded-full border-slate-200 bg-white px-4 text-xs font-semibold text-ink hover:border-blue-200/80 hover:bg-[#EFF6FF] hover:text-[#16324F]"
                      >
                        Lihat Diff
                      </Button>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <ScrollArea className="h-[460px] w-full">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <caption className="sr-only">
                  Tabel catatan Audit Trail append-only untuk mutasi stok, redistribusi, dan
                  verifikasi kurir
                </caption>
                <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id} className="border-b border-slate-200/80">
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
                            className="px-4 py-2 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted"
                          >
                            {canSort ? (
                              <button
                                type="button"
                                onClick={header.column.getToggleSortingHandler()}
                                className="inline-flex min-h-[44px] items-center gap-1.5 text-left font-heading text-xs font-bold uppercase tracking-wider text-ink-muted transition-colors hover:text-[#16324F]"
                              >
                                <table.FlexRender header={header} />
                                <ArrowUpDown className="size-3.5 shrink-0" aria-hidden="true" />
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
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className="border-l-2 border-l-transparent transition-colors hover:border-l-[#1D4ED8] hover:bg-[#EFF6FF]/60"
                    >
                      {row.getAllCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-3.5 align-middle">
                          <table.FlexRender cell={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(selectedLog)}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null)
        }}
        title={selectedLog ? `Detail Audit: ${formatActionLabel(selectedLog.action)}` : ''}
        description={
          selectedLog
            ? `Referensi ${selectedLog.entity_id} (${formatEntityLabel(selectedLog.entity_type)}) oleh ${selectedLog.actor_name}`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedLog && (
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-[#F6F7F9] p-4">
                <div className="font-mono text-xs font-semibold text-ink-muted">
                  Nilai Sebelum (Old)
                </div>
                <pre className="mt-2 overflow-x-auto font-mono text-xs text-ink">
                  {JSON.stringify(selectedLog.old_values, null, 2) || 'null'}
                </pre>
              </div>
              <div className="rounded-2xl border border-blue-200/80 bg-[#EFF6FF] p-4 text-ink">
                <div className="font-mono text-xs font-semibold text-[#16324F]">
                  Nilai Sesudah (New)
                </div>
                <pre className="mt-2 overflow-x-auto font-mono text-xs text-slate-900">
                  {JSON.stringify(selectedLog.new_values, null, 2)}
                </pre>
              </div>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3 font-mono text-xs text-ink-muted">
              <span>Integritas: Append-Only (Read-Only)</span>
              <span>Waktu: {formatDateTimeID(selectedLog.created_at)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
