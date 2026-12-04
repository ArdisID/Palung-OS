import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Modal({
  open,
  onOpenChange,
  title,
  description = null,
  children,
  maxWidthClass = 'max-w-lg',
}) {
  const reducedMotion = useReducedMotion()

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.2, ease: 'easeOut' }}
                className="fixed inset-0 z-50 bg-ink/50"
              />
            </Dialog.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
              <Dialog.Content asChild>
                <motion.div
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    'pointer-events-auto max-h-[90dvh] w-full overflow-y-auto rounded-3xl border border-slate-200/80 bg-white p-6 text-ink shadow-float-lg',
                    maxWidthClass,
                  )}
                >
                  <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <Dialog.Title className="font-heading text-lg font-bold text-ink">
                        {title}
                      </Dialog.Title>
                      {description && (
                        <Dialog.Description className="mt-1 text-sm text-ink-muted">
                          {description}
                        </Dialog.Description>
                      )}
                    </div>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        aria-label="Tutup dialog"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-ink-muted transition-colors hover:bg-mist hover:text-ink"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </Dialog.Close>
                  </div>
                  <div className="mt-4">{children}</div>
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description = null,
  children,
}) {
  const reducedMotion = useReducedMotion()

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.22, ease: 'easeOut' }}
                className="fixed inset-0 z-50 bg-ink/50"
              />
            </Dialog.Overlay>
            <Dialog.Content asChild>
              <motion.aside
                initial={reducedMotion ? { opacity: 1 } : { x: '100%' }}
                animate={{ x: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { x: '100%' }}
                transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200/80 bg-white text-ink shadow-float-lg"
              >
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
                  <div>
                    <Dialog.Title className="font-heading text-lg font-bold text-ink">
                      {title}
                    </Dialog.Title>
                    {description && (
                      <Dialog.Description className="mt-1 text-sm text-ink-muted">
                        {description}
                      </Dialog.Description>
                    )}
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Tutup panel rincian"
                      className="flex size-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-ink-muted transition-colors hover:bg-mist hover:text-ink"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </Dialog.Close>
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
              </motion.aside>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
