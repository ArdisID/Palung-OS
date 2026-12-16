import { useId } from 'react'
import { cn } from '@/lib/utils'

const SIZE_MAP = {
  sm: { cls: 'size-8', wordCls: 'text-base' },
  md: { cls: 'size-9', wordCls: 'text-base' },
  lg: { cls: 'size-11', wordCls: 'text-lg' },
}

export function PalungLogoMark({
  className = '',
  tone = 'light',
  compact = false,
}) {
  const rawId = useId()
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '')
  const gradientId = `palung-logo-grad-${safeId}`
  const maskId = `palung-logo-mask-${safeId}`
  const isDark = tone === 'dark'

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      data-brand-mark="palung"
      data-tone={tone}
      role={compact ? 'img' : undefined}
      aria-label={compact ? 'PALUNG-OS' : undefined}
      aria-hidden={compact ? undefined : true}
      className={cn('shrink-0', className)}
    >
      <defs>
        {!isDark && (
          <linearGradient
            id={gradientId}
            x1="12"
            y1="6"
            x2="52"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#3B76F6" />
            <stop offset="100%" stopColor="#002CF3" />
          </linearGradient>
        )}
        <mask id={maskId}>
          <rect width="64" height="64" fill="white" />
          <rect x="21" y="21" width="24" height="9" rx="2.5" fill="black" />
          <rect x="21" y="27" width="3" height="3" fill="black" />
          <rect x="29" y="14" width="9" height="24" rx="2.5" fill="black" />
        </mask>
      </defs>

      <path
        d="M 12 6 H 32 A 20 20 0 0 1 32 46 H 29 V 38 L 21 30 V 58 H 12 Z"
        fill={isDark ? '#FFFFFF' : `url(#${gradientId})`}
        mask={`url(#${maskId})`}
      />
      <polygon
        points="21,30 29,30 29,38"
        fill={isDark ? 'rgba(255, 255, 255, 0.45)' : '#38BDF8'}
      />
    </svg>
  )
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
      <PalungLogoMark
        tone={tone}
        compact={compact}
        className={dim.cls}
      />
      {!compact && (
        <div className="min-w-0 text-left">
          <div
            className={cn(
              'truncate font-display font-bold tracking-[-0.03em]',
              dim.wordCls,
              isDark ? 'text-white' : 'text-[#06076A]',
            )}
          >
            PALUNG-OS
          </div>
          {subtitle && (
            <div
              className={cn(
                'truncate text-xs',
                isDark ? 'text-white/80' : 'text-slate-600',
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
