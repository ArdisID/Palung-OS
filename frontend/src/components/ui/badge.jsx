import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default:  'border-teal-200 bg-teal-50 text-brand-700',
        ink:      'border-ink bg-ink text-white',
        lime:     'border-lime-border bg-lime text-ink',
        secondary:'border-slate-200 bg-mist text-ink',
        outline:  'border-slate-300 bg-white text-slate-700',
        critical: 'border-red-200 bg-red-50 text-red-700',
        warning:  'border-amber-200 bg-amber-50 text-amber-700',
        safe:     'border-emerald-200 bg-emerald-50 text-emerald-700',
        surplus:  'border-blue-200 bg-blue-50 text-blue-700',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

export function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
