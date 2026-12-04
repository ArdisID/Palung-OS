import * as PopoverPrimitive from '@radix-ui/react-popover'
import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

export const Popover = PopoverPrimitive.Root
export const PopoverTrigger = PopoverPrimitive.Trigger

export const PopoverContent = forwardRef(function PopoverContent(
  { className, align = 'end', sideOffset = 8, ...props },
  ref,
) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        className={cn(
          'z-50 w-80 origin-[var(--radix-popover-content-transform-origin)] rounded-lg border border-slate-200/80 bg-white p-4 text-slate-900 shadow-md outline-none data-[state=open]:animate-popover-in data-[state=closed]:animate-popover-out',
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
})
