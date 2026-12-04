import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all duration-150 ease-out active:scale-[0.98] disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:bg-slate-200 disabled:text-slate-600 disabled:border-slate-200 [&_svg]:pointer-events-none [&_svg:not([class*="size-"])]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-brand-700 text-white border border-brand-700 hover:bg-brand-800 hover:border-brand-800 active:bg-teal-950 shadow-sm',
        primary:
          'bg-brand-700 text-white border border-brand-700 hover:bg-brand-800 hover:border-brand-800 active:bg-teal-950 shadow-sm',
        secondary:
          'bg-white text-brand-700 border border-brand-700 hover:bg-brand-50 active:bg-brand-100',
        ink:
          'bg-ink text-white border border-ink hover:bg-slate-800 hover:border-slate-800 active:bg-slate-950 shadow-sm',
        lime:
          'bg-lime text-ink border border-lime-border hover:bg-lime-hover active:bg-[#C6E33D] font-semibold shadow-sm',
        outline:
          'border border-slate-200 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-300',
        destructive:
          'bg-status-critical text-white border border-status-critical hover:bg-red-800 active:bg-red-900',
        danger:
          'bg-status-critical text-white border border-status-critical hover:bg-red-800 active:bg-red-900',
        dangerOutline:
          'bg-white text-status-critical border border-status-critical-border hover:bg-red-50 active:bg-red-100',
        ghost:
          'bg-transparent text-slate-700 border border-transparent hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200',
        link: 'text-brand-700 underline-offset-4 hover:underline',
      },
      size: {
        default: 'min-h-[44px] px-4 py-2',
        md: 'min-h-[44px] px-4 py-2',
        sm: 'min-h-[38px] md:min-h-[36px] px-3 py-1.5 text-sm',
        lg: 'min-h-[48px] px-5 py-2.5 text-base',
        icon: 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export const Button = forwardRef(function Button(
  {
    className,
    variant,
    size,
    asChild = false,
    type = 'button',
    ...props
  },
  ref,
) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
})
