import { motion, useReducedMotion } from 'framer-motion'
import { BrandMark } from '@/components/ui/BrandMark'
import { cn } from '@/lib/utils'

export function WorkspaceLoader({
  label = 'Menyiapkan ruang kerja...',
  className = '',
  fullScreen = false,
}) {
  const shouldReduceMotion = useReducedMotion()

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="workspace-loader"
      className={cn(
        'relative flex w-full flex-col items-center justify-center overflow-hidden bg-[#FDFEFE] px-6 py-16',
        fullScreen ? 'min-h-screen' : 'min-h-[62vh]',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(238,244,255,0.75),transparent_68%)]"
      />

      <div className="relative z-10 flex flex-col items-center">
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : { scale: [1, 1.04, 1], opacity: [0.9, 1, 0.9] }
          }
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }
          }
        >
          <BrandMark compact size="lg" />
        </motion.div>

        <div
          aria-hidden="true"
          className="mt-5 h-[3px] w-36 overflow-hidden rounded-full bg-[#E4E9FA]"
        >
          <motion.div
            initial={shouldReduceMotion ? { x: 44 } : { x: -56 }}
            animate={shouldReduceMotion ? { x: 44 } : { x: [-56, 144] }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }
            }
            className="h-full w-14 rounded-full bg-[#002CF3]"
          />
        </div>

        <p className="mt-3 text-center text-xs font-medium text-[#504B66]">{label}</p>
      </div>
    </div>
  )
}
