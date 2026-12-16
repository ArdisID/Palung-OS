import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import { History, RotateCcw, Truck, WifiOff } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { AccountMenu } from '@/components/AccountMenu'
import { BrandMark } from '@/components/ui/BrandMark'
import { Button } from '@/components/ui/Button'
import { FloatingMobileDock } from '@/components/ui/FloatingMobileDock'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import {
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
 * Navigation bar for the courier workspace aligned with the Civic Light Clinical header.
 */
function CourierNavBar({
  items,
  counts,
  layoutId,
  shouldReduceMotion,
}) {
  const pillTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }

  return items.map((item) => {
    const { Icon } = item
    const count = counts[item.key] || 0

    return (
      <NavLink
        key={item.to}
        to={item.to}
        className={({ isActive }) =>
          cn(
            'relative inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-150',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3]',
            isActive ? 'font-semibold text-white' : 'text-[#504B66] hover:text-[#06076A]',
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
                className="absolute inset-0 rounded-full border border-[#002CF3] bg-[#002CF3] shadow-xs"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              <Icon
                className={cn(
                  'size-4 shrink-0 transition-colors duration-150',
                  isActive ? 'text-white' : 'text-[#64748B]',
                )}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">{item.label}</span>
              {count > 0 && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums leading-none transition-colors duration-150',
                    isActive
                      ? 'border border-white/25 bg-white/15 text-white'
                      : item.key === 'active'
                        ? 'border border-[#BFDBFE] bg-[#EFF4FF] text-[#002CF3]'
                        : 'border border-[#DCE6FA] bg-[#FDFEFE] text-[#504B66]',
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
  const isOnline = useOnlineStatus()
  const shouldReduceMotion = useReducedMotion()
  const queryClient = useQueryClient()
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
    toast.success('Data simulasi kurir direset')
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8FC] text-[#06076A]">
      <a href="#main-content" className="skip-link">
        Lewati ke daftar tugas
      </a>

      <header className="sticky top-0 z-30 border-b border-[#DCE6FA] bg-[#FDFEFE]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-4 py-2 lg:gap-4 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial sm:shrink-0">
            <Link
              to="/kurir/tugas"
              aria-label="Beranda Kurir PALUNG-OS"
              className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002CF3] focus-visible:ring-offset-2"
            >
              <BrandMark size="sm" subtitle={user?.title || 'Petugas Logistik'} className="hidden sm:flex" />
              <BrandMark compact size="sm" className="sm:hidden" />
            </Link>
            <div className="min-w-0 sm:hidden">
              <div className="truncate font-heading text-sm font-semibold text-[#06076A]">
                {user?.name || 'Petugas Logistik'}
              </div>
              <div className="truncate font-mono text-[11px] font-medium text-[#2563EB]">
                {user?.work_shift || 'Kurir Distribusi'}
              </div>
            </div>
          </div>

          <nav
            aria-label="Navigasi Kurir"
            className="hidden shrink-0 items-center gap-1 rounded-full border border-[#DCE6FA] bg-[#F1F5FD] p-1 md:flex"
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
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    onClick={handleResetSim}
                    aria-label="Reset data simulasi"
                    className="hidden size-11 min-h-[44px] min-w-[44px] rounded-full border-[#DCE6FA] bg-[#FDFEFE] p-0 text-[#06076A] hover:border-[#93C5FD] hover:bg-[#EFF4FF] hover:text-[#002CF3] md:inline-flex"
                  >
                    <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Reset Simulasi</TooltipContent>
              </Tooltip>
            )}

            <AccountMenu />
          </div>
        </div>
      </header>

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800 sm:px-6"
        >
          <div className="mx-auto flex max-w-[1440px] items-center gap-2">
            <WifiOff className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>Koneksi terputus. Daftar tugas tersimpan tetap dapat dilihat.</span>
          </div>
        </div>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1440px] flex-1 overflow-x-clip px-4 pb-28 pt-6 sm:px-6 md:pb-10"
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
        badgeCounts={{ active: activeCount }}
        ariaLabel="Navigasi Bawah Kurir"
        layoutId="kurir-mobile-dock-circle"
        tone="kurir"
        className="max-w-sm md:hidden"
      />
    </div>
  )
}
