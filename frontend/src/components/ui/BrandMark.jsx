import palungMark from '@/assets/palung-mark.png'
import { cn } from '@/lib/utils'

const SIZE_MAP = {
  sm: { px: 32, cls: 'size-8' },
  md: { px: 36, cls: 'size-9' },
  lg: { px: 44, cls: 'size-11' },
}

export function BrandMark({
  compact = false,
  subtitle = null,
  size = 'md',
  tone = 'light',
  className = '',
}) {
  const dim = SIZE_MAP[size] || SIZE_MAP.md
  const isDark = tone === 'dark'

  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <div
        className={cn(
          'flex shrink-0 items-center justify-center rounded-md p-0.5',
          isDark ? 'bg-white/95' : 'bg-transparent',
        )}
      >
        <img
          src={palungMark}
          alt={compact ? 'PALUNG-OS' : ''}
          width={dim.px}
          height={dim.px}
          className={cn('shrink-0 object-contain', dim.cls)}
        />
      </div>
      {!compact && (
        <div className="min-w-0">
          <div
            className={cn(
              'truncate font-heading text-base font-bold tracking-tight',
              isDark ? 'text-white' : 'text-slate-900',
            )}
          >
            PALUNG-OS
          </div>
          {subtitle && (
            <div
              className={cn(
                'truncate text-xs',
                isDark ? 'text-slate-300' : 'text-slate-600',
              )}
            >
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
