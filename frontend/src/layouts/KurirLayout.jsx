import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import { History, RotateCcw, Truck, WifiOff } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { AccountMenu } from '@/components/AccountMenu'
import { BrandMark } from '@/components/ui/BrandMark'
import { Button } from '@/components/ui/Button'
import { FloatingMobileDock } from '@/components/ui/FloatingMobileDock'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import {
  authService,
  courierService,
  resetSimulationDb,
  USE_MOCK,
} from '@/lib/serviceAdapter'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/useAuthStore'

const COURIER_NAV_ITEMS = [
  { to: '/kurir/tugas', label: 'Tugas Aktif', Icon: Truck, key: 'active' },
  { to: '/kurir/riwayat', label: 'Riwayat', Icon: History, key: 'completed' },
]

/**
 * Navigation bar for the courier workspace with a lightweight sliding pill indicator.
 */
function CourierNavBar({
  items,
  counts,
  layoutId,
  shouldReduceMotion,
}) {
  const pillTransition = shouldReduceMotion
    ? { duration: 0 }
    : { type: 'spring', stiffness: 460, damping: 34, mass: 0.7 }

  return items.map((item) => {
    const { Icon } = item
    const count = counts[item.key] || 0
    const isActiveBadgeHighlight = item.key === 'active'

    return (
      <NavLink
        key={item.to}
        to={item.to}
        className={({ isActive }) =>
          cn(
            'relative flex min-h-[44px] items-center justify-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors duration-150',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700',
            isActive ? 'text-white' : 'text-ink-muted hover:text-ink',
          )
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.span
                layoutId={layoutId}
                aria-hidden="true"
                transition={pillTransition}
                className="absolute inset-0 rounded-full bg-ink shadow-sm"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              <Icon
                className={cn(
                  'size-3.5 shrink-0 transition-colors duration-150',
                  isActive ? 'text-lime' : 'text-ink-muted',
                )}
                aria-hidden="true"
              />
              <span>{item.label}</span>
              {count > 0 && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums transition-colors duration-150',
                    isActive
                      ? isActiveBadgeHighlight
                        ? 'bg-lime text-ink'
                        : 'bg-white/20 text-white'
                      : 'bg-white text-ink',
                  )}
                >
                  {count}
                </span>
              )}
            </span>
          </>
        )}
      </NavLink>
    )
  })
}

export function KurirLayout() {
  const user = useAuthStore((s) => s.user)
  const setSession = useAuthStore((s) => s.setSession)
  const isOnline = useOnlineStatus()
  const shouldReduceMotion = useReducedMotion()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()

  const deliveriesQuery = useQuery({
    queryKey: ['courier-deliveries'],
    queryFn: () => courierService.getDeliveries(),
  })

  const allDeliveries = deliveriesQuery.data || []
  const activeCount = allDeliveries.filter((d) =>
    ['assigned', 'in_transit'].includes(d.status),
  ).length
  const completedCount = allDeliveries.filter((d) => d.status === 'delivered').length
  const navCounts = { active: activeCount, completed: completedCount }

  function handleResetSim() {
    resetSimulationDb()
    queryClient.invalidateQueries()
    toast.success('Data simulasi kurir direset.')
  }

  async function handleSwitchToDinkes() {
    const session = await authService.loginDemo(1)
    setSession(session)
    toast.success(`Beralih ke ${session.user.name}`)
    navigate('/dinkes/command-center', { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col bg-mist text-ink">
      <a href="#main-content" className="skip-link">
        Lewati ke daftar tugas
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 px-4 py-2.5 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="shrink-0 sm:hidden">
              <BrandMark compact size="sm" />
            </div>
            <div className="hidden shrink-0 sm:block">
              <BrandMark size="sm" subtitle={user?.title || 'Petugas Logistik'} />
            </div>
            <div className="min-w-0 sm:hidden">
              <div className="truncate font-heading text-sm font-bold text-ink">
                {user?.name || 'Petugas Logistik'}
              </div>
              <div className="truncate text-[11px] text-ink-muted">
                {user?.work_shift || 'Kurir Distribusi'}
              </div>
            </div>
          </div>

          <nav
            aria-label="Navigasi Kurir"
            className="hidden items-center gap-1 rounded-full border border-slate-200/80 bg-mist p-1 md:flex"
          >
            <CourierNavBar
              items={COURIER_NAV_ITEMS}
              counts={navCounts}
              layoutId="kurir-desktop-nav-pill"
              shouldReduceMotion={shouldReduceMotion}
            />
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {USE_MOCK && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSwitchToDinkes}
                  className="hidden min-h-[44px] rounded-full px-3.5 text-ink lg:inline-flex"
                >
                  Ke Dinkes
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetSim}
                  aria-label="Reset data simulasi"
                  className="hidden min-h-[44px] rounded-full border-slate-300 px-3.5 text-ink hover:bg-mist md:inline-flex"
                >
                  <RotateCcw aria-hidden="true" />
                  <span>Reset</span>
                </Button>
              </>
            )}

            <AccountMenu />
          </div>
        </div>
      </header>

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-amber-500/40 bg-amber-50 px-4 py-2 text-xs font-medium text-status-warning sm:px-6"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2">
            <WifiOff className="size-4 shrink-0" aria-hidden="true" />
            <span>Koneksi terputus. Daftar tugas tersimpan tetap dapat dilihat.</span>
          </div>
        </div>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 overflow-x-clip px-4 pb-28 pt-5 sm:px-6 sm:pt-6 md:pb-8"
      >
        <motion.div
          key={location.pathname}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
          }
        >
          <Outlet />
        </motion.div>
      </main>

      <FloatingMobileDock
        items={COURIER_NAV_ITEMS}
        badgeCounts={navCounts}
        ariaLabel="Navigasi Bawah Kurir"
        layoutId="kurir-mobile-dock-circle"
        tone="kurir"
        className="max-w-sm md:hidden"
      />
    </div>
  )
}
