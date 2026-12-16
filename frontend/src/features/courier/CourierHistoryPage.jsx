import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, MapPin } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateView'
import { ColdChainBadge, WorkflowStatusBadge } from '@/components/ui/StatusBadge'
import { courierService } from '@/lib/serviceAdapter'
import { cn, formatDateTimeID } from '@/lib/utils'

function HistorySkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Memuat riwayat pengantaran...</span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((idx) => (
          <Card key={idx} className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
            <CardContent className="flex flex-col gap-2.5 p-5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-4 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2].map((idx) => (
          <Card key={idx} className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
            <CardContent className="flex flex-col gap-2.5 p-5">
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-[#06076A] sm:text-[28px]">
            Riwayat Pengantaran Selesai
          </h1>
          <p className="mt-1 text-sm text-[#504B66]">
            Daftar pengiriman yang telah terverifikasi token serah terima 6-digit dan masuk buku
            audit permanen.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-3.5 py-2 text-xs font-medium text-[#0F766E]">
          <CheckCircle2 className="size-4" strokeWidth={1.5} aria-hidden="true" />
          <span className="tabular-nums">{completed.length} Pengantaran Selesai</span>
        </span>
      </div>

      {/* Summary KPI Row */}
      <section aria-label="Ringkasan riwayat kurir" className="grid gap-4 sm:grid-cols-3">
        <Card className="rounded-2xl border-[#DCE6FA] border-l-[3px] border-l-[#002CF3] bg-[#FDFEFE] shadow-xs">
          <CardContent className="flex flex-col gap-2.5 p-5">
            <span className="text-xs font-medium text-[#504B66]">Total terkirim</span>
            <div className="font-heading text-[28px] font-medium leading-none tabular-nums tracking-[-0.02em] text-[#06076A]">
              {completed.length}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="inline-flex items-center rounded-md border border-[#99F6E4] bg-[#F0FDFA] px-2 py-0.5 font-medium text-[#0F766E]">
                Audit permanen
              </span>
              <span>Terverifikasi token</span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
          <CardContent className="flex flex-col gap-2.5 p-5">
            <span className="text-xs font-medium text-[#504B66]">Rantai dingin terjaga</span>
            <div
              className={cn(
                'font-heading text-[28px] font-medium leading-none tabular-nums tracking-[-0.02em]',
                coldChainCompleted > 0 ? 'text-[#0284C7]' : 'text-[#06076A]',
              )}
            >
              {coldChainCompleted}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="inline-flex items-center rounded-md border border-[#BAE6FD] bg-[#F0F9FF] px-2 py-0.5 font-medium text-[#0369A1]">
                Suhu 2-8C
              </span>
              <span>Pengantaran terkendali</span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
          <CardContent className="flex flex-col gap-2.5 p-5">
            <span className="text-xs font-medium text-[#504B66]">Jarak tertempuh</span>
            <div className="font-heading text-[28px] font-medium leading-none tabular-nums tracking-[-0.02em] text-[#06076A]">
              {totalDistance.toFixed(1)}
              <span className="ml-1 text-sm font-normal text-[#64748B]">km</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="inline-flex items-center rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2 py-0.5 font-medium text-[#504B66]">
                Koridor Puskesmas
              </span>
              <span>Akumulasi selesai</span>
            </div>
          </CardContent>
        </Card>
      </section>

      {completed.length === 0 ? (
        <Card className="rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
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
              <Card className="flex w-full flex-col justify-between rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-xs">
                <CardContent className="flex flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2.5 py-0.5 font-mono text-xs font-medium text-[#002CF3]">
                      {item.request?.request_code}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <WorkflowStatusBadge status={item.status} />
                      {item.requires_cold_chain && <ColdChainBadge />}
                    </div>
                  </div>

                  <div>
                    <h2 className="font-heading text-base font-semibold text-[#06076A]">
                      {item.medicine?.generic_name} {item.medicine?.strength} (
                      {item.request?.approved_qty || item.request?.requested_qty}{' '}
                      {item.medicine?.unit})
                    </h2>
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#504B66]">
                      <MapPin
                        className="size-4 shrink-0 text-[#002CF3]"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>
                        {item.donor?.name} &rarr; {item.receiver?.name}
                      </span>
                    </div>
                  </div>

                  {item.delivery_notes && (
                    <p className="rounded-xl border border-[#DCE6FA] bg-[#F8FAFE] px-3 py-2 text-xs text-[#504B66]">
                      {item.delivery_notes}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8EFFC] pt-3 font-mono text-[11px] tabular-nums text-[#64748B]">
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
