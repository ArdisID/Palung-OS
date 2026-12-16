import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

export const FormField = forwardRef(function FormField(
  {
    id,
    label,
    error = null,
    hint = null,
    startAdornment = null,
    endAdornment = null,
    className = '',
    inputClassName = '',
    ...props
  },
  ref,
) {
  const errorId = error ? `${id}-error` : undefined
  const hintId = hint ? `${id}-hint` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="block text-sm font-medium text-slate-900">
        {label}
      </label>
      <div className="relative flex items-center">
        {startAdornment && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
            {startAdornment}
          </div>
        )}
        <input
          ref={ref}
          id={id}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={cn(
            'min-h-[44px] w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 transition-colors',
            startAdornment ? 'pl-10' : '',
            endAdornment ? 'pr-12' : '',
            error
              ? 'border-status-critical focus:border-status-critical'
              : 'border-slate-300 focus:border-ink',
            inputClassName,
          )}
          {...props}
        />
        {endAdornment && (
          <div className="absolute inset-y-0 right-0 flex items-center">{endAdornment}</div>
        )}
      </div>
      {hint && !error && (
        <p id={hintId} className="text-xs text-slate-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-status-critical">
          {error}
        </p>
      )}
    </div>
  )
})
