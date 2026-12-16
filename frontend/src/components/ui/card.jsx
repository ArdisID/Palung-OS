import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

export const Card = forwardRef(function Card(
  { className, variant = 'default', ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        'rounded-3xl border shadow-card',
        variant === 'obsidian'
          ? 'border-slate-800 bg-[#0B1120] text-white shadow-[0_24px_60px_rgba(11,17,32,0.16)]'
          : 'border-slate-200/80 bg-white text-ink',
        className,
      )}
      {...props}
    />
  )
})

export const CardHeader = forwardRef(function CardHeader({ className, ...props }, ref) {
  return (
    <div
      ref={ref}
      className={cn('flex flex-col gap-1.5 p-5', className)}
      {...props}
    />
  )
})

export const CardTitle = forwardRef(function CardTitle(
  { as: Comp = 'h3', className, ...props },
  ref,
) {
  return (
    <Comp
      ref={ref}
      className={cn('font-heading text-base font-semibold leading-snug tracking-tight text-slate-900', className)}
      {...props}
    />
  )
})

export const CardDescription = forwardRef(function CardDescription(
  { className, ...props },
  ref,
) {
  return (
    <p
      ref={ref}
      className={cn('text-sm text-slate-600', className)}
      {...props}
    />
  )
})

export const CardContent = forwardRef(function CardContent({ className, ...props }, ref) {
  return <div ref={ref} className={cn('px-5 pb-5', className)} {...props} />
})

export const CardFooter = forwardRef(function CardFooter({ className, ...props }, ref) {
  return (
    <div
      ref={ref}
      className={cn('flex items-center border-t border-slate-200/80 px-5 py-3.5', className)}
      {...props}
    />
  )
})
