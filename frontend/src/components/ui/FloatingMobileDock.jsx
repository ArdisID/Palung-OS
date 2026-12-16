import { motion, useReducedMotion } from 'framer-motion'
import { NavLink, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'

const DOCK_TONES = {
  apoteker: {
    activeCircle: 'border border-[#0F766E] bg-[#0F766E] shadow-[0_8px_20px_rgba(15,118,110,0.26)]',
    activeIcon: 'text-white',
    activeLabel: 'font-semibold text-[#06076A]',
    inactiveIcon: 'text-[#504B66] group-hover:text-[#06076A]',
    inactiveLabel: 'font-medium text-[#504B66] group-hover:text-[#06076A]',
    badge: 'border border-white bg-[#B91C1C] text-white',
    focusRing: 'focus-visible:ring-[#002CF3]',
  },
  apoteker_surplus: {
    activeCircle: 'border border-[#0284C7] bg-[#0284C7] shadow-[0_8px_20px_rgba(2,132,199,0.26)]',
    activeIcon: 'text-white',
    activeLabel: 'font-semibold text-[#06076A]',
    inactiveIcon: 'text-[#504B66] group-hover:text-[#06076A]',
    inactiveLabel: 'font-medium text-[#504B66] group-hover:text-[#06076A]',
    badge: 'border border-white bg-[#B91C1C] text-white',
    focusRing: 'focus-visible:ring-[#002CF3]',
  },
  dinkes: {
    activeCircle: 'border border-[#002CF3] bg-[#002CF3] shadow-[0_8px_20px_rgba(0,44,243,0.28)]',
    activeIcon: 'text-white',
    activeLabel: 'font-semibold text-[#06076A]',
    inactiveIcon: 'text-[#504B66] group-hover:text-[#06076A]',
    inactiveLabel: 'font-medium text-[#504B66] group-hover:text-[#06076A]',
    badge: 'border border-white bg-[#B91C1C] text-white',
    focusRing: 'focus-visible:ring-[#002CF3]',
  },
  kurir: {
    activeCircle: 'border border-[#002CF3] bg-[#002CF3] shadow-[0_8px_20px_rgba(0,44,243,0.28)]',
    activeIcon: 'text-white',
    activeLabel: 'font-semibold text-[#06076A]',
    inactiveIcon: 'text-[#504B66] group-hover:text-[#06076A]',
    inactiveLabel: 'font-medium text-[#504B66] group-hover:text-[#06076A]',
    badge: 'border border-white bg-[#06076A] text-white',
    focusRing: 'focus-visible:ring-[#002CF3]',
  },
}

/**
 * Generates an SVG capsule path (viewBox 0 0 360 64) with a smooth concave
 * cubic Bezier scoop centered on `cx`, maintaining identical command topology
 * so Framer Motion animates smoothly across all tab positions.
 */
function buildNotchPath(cx) {
  const left = Math.max(17, cx - 43)
  const right = Math.min(343, cx + 43)
  return [
    'M 17 1',
    `L ${left} 1`,
    `C ${cx - 27} 1 ${cx - 31} 35 ${cx} 35`,
    `C ${cx + 31} 35 ${cx + 27} 1 ${right} 1`,
    'L 343 1',
    'A 16 16 0 0 1 359 17',
    'L 359 41',
    'A 22 22 0 0 1 337 63',
    'L 23 63',
    'A 22 22 0 0 1 1 41',
    'L 1 17',
    'A 16 16 0 0 1 17 1',
    'Z',
  ].join(' ')
}

function getBadgeCount(item, badgeCounts) {
  return badgeCounts?.[item.to] ?? badgeCounts?.[item.key] ?? item.badgeCount ?? 0
}

/**
 * Light Mode dynamic sliding curved-notch bottom navigation dock
 * supporting 2-item (Kurir) and 3-item (Apoteker, Admin Dinkes) workspaces.
 */
export function FloatingMobileDock({
  items,
  badgeCounts = {},
  ariaLabel = 'Navigasi Bawah Workspace',
  layoutId = 'floating-mobile-dock-circle',
  tone = 'apoteker',
  className = '',
}) {
  const shouldReduceMotion = useReducedMotion()
  const location = useLocation()

  if (!Array.isArray(items) || items.length === 0) return null

  const palette = DOCK_TONES[tone] || DOCK_TONES.apoteker
  const notchTransition = shouldReduceMotion
    ? { duration: 0 }
    : { type: 'spring', stiffness: 420, damping: 32 }

  const foundIndex = items.findIndex(
    (item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`),
  )
  const activeIndex = foundIndex >= 0 ? foundIndex : 0
  const cx = (360 / items.length) * (activeIndex + 0.5)

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        'fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-40 h-[64px] w-[min(calc(100%-1.5rem),360px)] -translate-x-1/2 overflow-visible',
        className,
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 360 64"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_10px_28px_rgba(6,7,106,0.08)]"
      >
        <motion.path
          initial={false}
          animate={{ d: buildNotchPath(cx) }}
          transition={notchTransition}
          fill="#FDFEFE"
          stroke="#DCE6FA"
          strokeWidth="1"
        />
      </svg>

      <div
        className={cn(
          'relative z-10 grid h-full items-stretch gap-0 px-0',
          items.length === 2 ? 'grid-cols-2' : 'grid-cols-3',
        )}
      >
        {items.map((item) => {
          const Icon = item.icon || item.Icon
          const label = item.shortLabel || item.label
          const badgeCount = getBadgeCount(item, badgeCounts)

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'group relative flex min-h-[48px] w-full flex-col items-center justify-end pb-2 pt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                palette.focusRing,
              )}
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <span className="absolute -top-6 left-1/2 flex size-[50px] -translate-x-1/2 items-center justify-center">
                      <motion.span
                        layoutId={layoutId}
                        aria-hidden="true"
                        transition={notchTransition}
                        className={cn('absolute inset-0 rounded-full shadow-md', palette.activeCircle)}
                      />
                      {Icon && (
                        <Icon
                          className={cn('relative z-10 size-5 shrink-0', palette.activeIcon)}
                          aria-hidden="true"
                        />
                      )}
                      {badgeCount > 0 && (
                        <span
                          className={cn(
                            'absolute -right-0.5 -top-0.5 z-20 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold leading-none tabular-nums shadow-sm',
                            palette.badge,
                          )}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="relative mb-1 inline-flex size-6 items-center justify-center">
                      {Icon && (
                        <Icon
                          className={cn(
                            'size-[19px] shrink-0 transition-colors duration-150',
                            palette.inactiveIcon,
                          )}
                          aria-hidden="true"
                        />
                      )}
                      {badgeCount > 0 && (
                        <span
                          className={cn(
                            'absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold leading-none tabular-nums shadow-sm',
                            palette.badge,
                          )}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </span>
                  )}

                  <span
                    className={cn(
                      'max-w-[92%] truncate text-[11px] leading-none transition-colors duration-150',
                      isActive ? palette.activeLabel : palette.inactiveLabel,
                    )}
                  >
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
