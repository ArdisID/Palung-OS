import { AlertCircle, FolderOpen, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function Skeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-slate-200/70', className)}
    />
  )
}

export function DashboardSkeleton({ label = 'Memuat data dashboard...' }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-5">
      <span className="sr-only">{label}</span>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-9 w-44" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="size-8 rounded-lg" />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <Skeleton className="h-5 w-48" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-64 w-full rounded-lg" />
          </CardContent>
        </Card>
        <Card className="xl:col-span-5">
          <CardHeader>
            <Skeleton className="h-5 w-44" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-64 w-full rounded-lg" />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export function TableSkeleton({ rows = 5, label = 'Memuat tabel data...' }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-5">
      <span className="sr-only">{label}</span>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="size-8 rounded-lg" />
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-9 w-56" />
        </CardHeader>
        <CardContent className="flex flex-col gap-3 pt-4">
          {Array.from({ length: rows }).map((_, idx) => (
            <Skeleton key={idx} className="h-11 w-full" />
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

export function LoadingState({ label = 'Memuat data logistik...', className = '' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-card',
        className,
      )}
    >
      <Loader2
        aria-hidden="true"
        className="size-7 animate-spin text-brand-700"
      />
      <p className="mt-3 text-sm font-medium text-ink-muted">{label}</p>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  actionLabel = null,
  onAction = null,
  className = '',
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white px-6 py-10 text-center shadow-card',
        className,
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-full border border-slate-200/80 bg-mist text-ink-muted">
        <FolderOpen className="size-5" aria-hidden="true" />
      </div>
      <h2 className="mt-3 font-heading text-base font-bold text-ink">
        {title}
      </h2>
      <p className="mt-1 max-w-md text-sm text-ink-muted">{description}</p>
      {actionLabel && onAction && (
        <Button
          variant="outline"
          size="sm"
          onClick={onAction}
          className="mt-4 min-h-[44px] rounded-full border-slate-300 px-4 font-semibold text-ink hover:bg-mist"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  )
}

export function ErrorState({
  title = 'Gagal memuat data',
  description = 'Terjadi gangguan saat mengambil data dari layanan. Periksa koneksi atau ulangi permintaan.',
  onRetry = null,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-3xl border border-red-200 bg-red-50 px-6 py-10 text-center',
        className,
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-full border border-red-200 bg-white text-status-critical">
        <AlertCircle className="size-5" aria-hidden="true" />
      </div>
      <h2 className="mt-3 font-heading text-base font-bold text-ink">
        {title}
      </h2>
      <p className="mt-1 max-w-md text-sm text-slate-700">{description}</p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="mt-4 min-h-[44px] rounded-full border-red-200 bg-white px-4 font-semibold text-status-critical hover:bg-red-100"
        >
          <RefreshCw data-icon="inline-start" aria-hidden="true" />
          <span>Muat Ulang</span>
        </Button>
      )}
    </div>
  )
}
