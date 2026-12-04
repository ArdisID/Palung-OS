import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, MapPin, PackageCheck, Route, Snowflake } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateView'
import { ColdChainBadge, WorkflowStatusBadge } from '@/components/ui/StatusBadge'
import { courierService } from '@/lib/serviceAdapter'
import { formatDateTimeID } from '@/lib/utils'

function HistorySkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-5">
      <span className="sr-only">Memuat riwayat pengantaran...</span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((idx) => (
          <Card key={idx} className="rounded-3xl">
            <CardContent className="p-5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-2 h-7 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {[1, 2].map((idx) => (
          <Card key={idx} className="rounded-3xl">
            <CardContent className="flex flex-col gap-2 p-5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-5 w-56" />
              <Skeleton className="h-4 w-64" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export function CourierHistoryPage() {
  const deliveriesQuery = useQuery({
    queryKey: ['courier-deliveries'],
    queryFn: () => courierService.getDeliveries(),
  })

  if (deliveriesQuery.isLoading) {
    return <HistorySkeleton />
  }

  if (deliveriesQuery.isError) {
    return (
      <ErrorState
        title="Gagal memuat riwayat kurir"
        onRetry={() => deliveriesQuery.refetch()}
      />
    )
  }

  const completed = (deliveriesQuery.data || []).filter((d) => d.status === 'delivered')
  const coldChainCompleted = completed.filter((d) => d.requires_cold_chain).length
  const totalDistance = completed.reduce(
    (sum, d) => sum + Number(d.request?.distance_km || 0),
    0,
  )

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">
            Riwayat Pengantaran Selesai
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Daftar pengiriman yang telah terverifikasi token serah terima 6-digit dan masuk buku
            audit permanen.
          </p>
        </div>
        <Badge variant="safe" className="rounded-full px-3.5 py-1.5 font-medium">
          <CheckCircle2 className="size-3.5" aria-hidden="true" />
          <span>{completed.length} Pengantaran Selesai</span>
        </Badge>
      </div>

      {/* Summary KPI Row */}
      <section aria-label="Ringkasan riwayat kurir" className="grid gap-4 sm:grid-cols-3">
        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-card">
          <CardContent className="flex items-center justify-between gap-3 p-5">
            <div>
              <div className="text-xs font-medium text-ink-muted">Total Terkirim</div>
              <div className="mt-1 font-heading text-3xl font-bold tabular-nums text-ink">
                {completed.length}
              </div>
            </div>
            <div className="flex size-10 items-center justify-center rounded-full bg-emerald-50 text-status-safe">
              <PackageCheck className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-card">
          <CardContent className="flex items-center justify-between gap-3 p-5">
            <div>
              <div className="text-xs font-medium text-ink-muted">Rantai Dingin Terjaga</div>
              <div className="mt-1 font-heading text-3xl font-bold tabular-nums text-brand-700">
                {coldChainCompleted}
              </div>
            </div>
            <div className="flex size-10 items-center justify-center rounded-full bg-teal-50 text-brand-700">
              <Snowflake className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-card">
          <CardContent className="flex items-center justify-between gap-3 p-5">
            <div>
              <div className="text-xs font-medium text-ink-muted">Jarak Tertempuh</div>
              <div className="mt-1 font-heading text-3xl font-bold tabular-nums text-ink">
                {totalDistance.toFixed(1)}
                <span className="ml-1 text-base font-semibold text-ink-muted">km</span>
              </div>
            </div>
            <div className="flex size-10 items-center justify-center rounded-full bg-lime text-ink">
              <Route className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
      </section>

      {completed.length === 0 ? (
        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-card">
          <CardContent className="p-6">
            <EmptyState
              title="Belum ada pengantaran selesai"
              description="Pengiriman yang selesai diverifikasi akan tercatat otomatis di halaman ini."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {completed.map((item) => (
            <article key={item.id} className="flex min-w-0">
              <Card className="flex w-full flex-col justify-between rounded-3xl border-slate-200/80 bg-white shadow-card">
                <CardContent className="flex flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-mist px-2.5 py-0.5 font-mono text-xs font-bold text-brand-700">
                      {item.request?.request_code}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <WorkflowStatusBadge status={item.status} />
                      {item.requires_cold_chain && <ColdChainBadge />}
                    </div>
                  </div>

                  <div>
                    <h2 className="font-heading text-base font-bold text-ink">
                      {item.medicine?.generic_name} {item.medicine?.strength} (
                      {item.request?.approved_qty || item.request?.requested_qty}{' '}
                      {item.medicine?.unit})
                    </h2>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
                      <MapPin className="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
                      <span>
                        {item.donor?.name} &rarr; {item.receiver?.name}
                      </span>
                    </div>
                  </div>

                  {item.delivery_notes && (
                    <p className="rounded-xl bg-mist px-3 py-2 text-xs text-ink-muted">
                      {item.delivery_notes}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 font-mono text-[11px] text-ink-muted">
                    <span>Selesai: {formatDateTimeID(item.delivered_at)}</span>
                    <span>
                      {item.request?.distance_km ?? '-'} km &middot; Batch{' '}
                      {item.batch?.batch_number}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
