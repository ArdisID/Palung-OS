import { ChevronDown } from 'lucide-react'
import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

/**
 * Pill-shaped select control with a custom ChevronDown positioned clear of rounded corners.
 */
export const PillSelect = forwardRef(function PillSelect(
  {
    children,
    className = '',
    wrapperClassName = '',
    startAdornment = null,
    ...props
  },
  ref,
) {
  return (
    <div className={cn('relative shrink-0', wrapperClassName)}>
      {startAdornment}
      <select
        ref={ref}
        className={cn(
          'min-h-[44px] w-full appearance-none rounded-full border border-slate-200 bg-white pr-10 text-xs font-semibold text-ink focus:border-[#16324F]',
          startAdornment ? 'pl-9' : 'pl-4',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
      />
    </div>
  )
})
