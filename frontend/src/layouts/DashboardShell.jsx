import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle,
  Bell,
  RotateCcw,
  Search,
  WifiOff,
} from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { AccountMenu } from '@/components/AccountMenu'
import { Badge } from '@/components/ui/badge'
import { BrandMark } from '@/components/ui/BrandMark'
import { Button } from '@/components/ui/Button'
import { FloatingMobileDock } from '@/components/ui/FloatingMobileDock'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { ROLE_NAVIGATION } from '@/layouts/navigationConfig'
import { getApotekerTheme } from '@/lib/apotekerTheme'
import {
  dashboardService,
  inventoryService,
  resetSimulationDb,
  USE_MOCK,
} from '@/lib/serviceAdapter'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/useAuthStore'

function AlertsPopover({
  alertsOpen,
  setAlertsOpen,
  criticalCount,
  activeRedistCount,
  criticalItems,
  role,
  ctaClass,
  hoverClass,
}) {
  return (
    <Popover open={alertsOpen} onOpenChange={setAlertsOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Notifikasi peringatan stok: ${criticalCount} kritis`}
          aria-expanded={alertsOpen}
          className={cn(
            'relative flex size-11 items-center justify-center rounded-full border border-slate-200/90 bg-white text-ink transition-colors',
            hoverClass,
          )}
        >
          <Bell className="size-4" strokeWidth={1.5} aria-hidden="true" />
          {criticalCount > 0 && (
            <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-status-critical font-mono text-[10px] font-semibold text-white">
              {criticalCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] p-4 shadow-[0_8px_24px_rgba(6,7,106,0.08)]"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-sm font-semibold text-[#06076A]">
              Peringatan Operasional
            </span>
            <Badge variant={criticalCount > 0 ? 'critical' : 'safe'}>
              {criticalCount} Kritis
            </Badge>
          </div>

          <p className="text-xs text-[#504B66]">
            {criticalCount} batch berstatus Kritis (DOI &le; 7 hari) dan{' '}
            {activeRedistCount} redistribusi aktif dalam pantauan
          </p>

          {criticalItems.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {criticalItems.map((batch) => (
                <Link
                  key={batch.id}
                  to={
                    role === 'admin_dinkes'
                      ? `/dinkes/command-center?fac=${batch.facility_id}`
                      : `/apoteker/inventaris?q=${encodeURIComponent(batch.batch_number)}`
                  }
                  onClick={() => setAlertsOpen(false)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-red-200/70 bg-red-50/60 px-3 py-2 text-xs transition-colors hover:bg-red-50"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#06076A]">
                      {batch.medicine?.generic_name}
                    </div>
                    <div className="truncate font-mono text-[11px] text-[#64748B]">
                      {batch.batch_number} &middot;{' '}
                      {batch.facility?.name?.replace('Puskesmas ', '')}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-status-critical">
                    {batch.doi} hr
                  </span>
                </Link>
              ))}
            </div>
          )}

          <Link
            to={role === 'admin_dinkes' ? '/dinkes/command-center' : '/apoteker/redistribusi'}
            onClick={() => setAlertsOpen(false)}
            className={cn(
              'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors',
              ctaClass,
            )}
          >
            <AlertTriangle className="size-4 text-white/90" strokeWidth={1.5} aria-hidden="true" />
            <span>Tinjau Sekarang</span>
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function HeaderActionCluster({
  shell,
  user,
  searchOpen,
  setSearchOpen,
  quickQuery,
  setQuickQuery,
  handleHeaderSearch,
  handleResetSim,
  alertsOpen,
  setAlertsOpen,
  criticalCount,
  activeRedistCount,
  criticalItems,
}) {
  return (
    <div className="flex shrink-0 items-center gap-2 lg:gap-1 xl:gap-2">
      <Popover open={searchOpen} onOpenChange={setSearchOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={shell.searchLabel}
            aria-expanded={searchOpen}
            className={cn(
              'hidden size-11 items-center justify-center rounded-full border border-slate-200/90 bg-white text-ink transition-colors lg:flex',
              shell.iconHover,
            )}
          >
            <Search className="size-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] p-4 shadow-[0_8px_24px_rgba(6,7,106,0.08)]"
        >
          <form
            onSubmit={(e) => {
              handleHeaderSearch(e)
              setSearchOpen(false)
            }}
            className="flex flex-col gap-2"
          >
            <label htmlFor="workspace-header-search" className="text-xs font-semibold text-[#06076A]">
              {shell.searchPrompt}
            </label>
            <div className="flex gap-2">
              <input
                id="workspace-header-search"
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={shell.searchPlaceholder}
                className={cn(
                  'min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-[#F6F8FC] px-3.5 text-xs text-[#06076A] placeholder:text-[#64748B]',
                  shell.inputFocus,
                )}
              />
              <Button
                type="submit"
                className={cn('min-h-[44px] rounded-xl px-4 text-xs font-semibold', shell.primaryBtn)}
              >
                Cari
              </Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>

      {USE_MOCK && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              onClick={handleResetSim}
              aria-label="Reset Simulasi"
              className={cn(
                'hidden size-11 min-h-[44px] min-w-[44px] rounded-full border-slate-200 bg-white p-0 text-xs font-semibold text-ink md:inline-flex',
                shell.iconHover,
              )}
            >
              <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Reset Simulasi</TooltipContent>
        </Tooltip>
      )}

      <AlertsPopover
        alertsOpen={alertsOpen}
        setAlertsOpen={setAlertsOpen}
        criticalCount={criticalCount}
        activeRedistCount={activeRedistCount}
        criticalItems={criticalItems}
        role={user?.role}
        ctaClass={shell.primaryBtn}
        hoverClass={shell.iconHover}
      />

      <AccountMenu />
    </div>
  )
}

function buildShellTheme(user, facility) {
  if (user?.role === 'admin_dinkes') {
    return {
      scopeClass: 'dinkes-light-scope',
      canvasBg: 'bg-[#F6F8FC]',
      headerBg: 'border-[#DCE6FA] bg-[#FDFEFE]',
      navBg: 'border-[#DCE6FA] bg-[#F1F5FD]',
      homePath: '/dinkes/command-center',
      homeAriaLabel: 'Beranda Admin Dinkes PALUNG-OS',
      navAriaLabel: 'Navigasi Admin Dinkes',
      dockAriaLabel: 'Navigasi Bawah Admin Dinkes',
      navLayoutId: 'dinkes-top-nav-pill',
      dockLayoutId: 'dinkes-mobile-dock-circle',
      dockTone: 'dinkes',
      mobileTitle: 'Admin Dinkes',
      subtitle: facility?.code || 'Dinas Kesehatan',
      searchLabel: 'Cari log audit atau kode transfer',
      searchPrompt: 'Cari Log Audit atau Kode Transfer',
      searchPlaceholder: 'REDIST, hendra, RDT-2026',
      activePill: 'border-[#002CF3] bg-[#002CF3] shadow-xs',
      activeText: 'text-white',
      inactiveText: 'text-[#504B66] hover:text-[#06076A]',
      activeIcon: 'text-white',
      inactiveIcon: 'text-[#64748B]',
      mobileSubtitleClass: 'text-[#2563EB]',
      focusRing: 'focus-visible:ring-[#002CF3]',
      iconHover: 'border-[#DCE6FA] text-[#06076A] hover:border-[#93C5FD] hover:bg-[#EFF4FF] hover:text-[#002CF3]',
      switcherBtn: 'border-[#DCE6FA] bg-[#EFF4FF] text-[#06076A] hover:bg-[#DBEAFE]/70',
      switcherItemActive: 'border-[#BFDBFE] bg-[#EFF4FF] text-[#06076A]',
      switcherCheck: 'text-[#002CF3]',
      primaryBtn: 'border-[#002CF3] bg-[#002CF3] text-white hover:bg-[#06076A]',
      inputFocus: 'focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15',
    }
  }

  const theme = getApotekerTheme(user)
  return {
    scopeClass: theme.isSurplus ? 'apoteker-sky-scope' : 'apoteker-lime-scope',
    canvasBg: 'bg-[#F6F8FC]',
    headerBg: 'border-[#DCE6FA] bg-[#FDFEFE]',
    navBg: 'border-[#DCE6FA] bg-[#F1F5FD]',
    homePath: '/apoteker/inventaris',
    homeAriaLabel: 'Beranda Apoteker PALUNG-OS',
    navAriaLabel: 'Navigasi Apoteker',
    dockAriaLabel: 'Navigasi Bawah Workspace',
    navLayoutId: 'apoteker-top-nav-pill',
    dockLayoutId: 'apoteker-mobile-dock-circle',
    dockTone: theme.isSurplus ? 'apoteker_surplus' : 'apoteker',
    mobileTitle: facility?.name?.replace('Puskesmas ', 'Pkm. ') || 'Apoteker',
    subtitle: facility?.code || 'Farmasi PKM',
    searchLabel: 'Cari obat, nomor batch, atau referensi',
    searchPrompt: 'Cari Obat atau Nomor Batch',
    searchPlaceholder: 'Amoxicillin, TLG-2409',
    activePill: cn(theme.navActivePill, 'shadow-xs'),
    activeText: 'text-white',
    inactiveText: 'text-[#504B66] hover:text-[#06076A]',
    activeIcon: 'text-white',
    inactiveIcon: 'text-[#64748B]',
    mobileSubtitleClass: theme.mobileSubtitleClass,
    focusRing: theme.focusRing,
    iconHover: cn('border-[#DCE6FA] text-[#06076A]', theme.outlineHover),
    switcherBtn: cn(theme.pillBorder, theme.pillBg, theme.pillText),
    switcherItemActive: cn(theme.pillBorder, theme.pillBg, theme.pillText),
    switcherCheck: theme.pillText,
    primaryBtn: theme.solidBtn,
    inputFocus: theme.inputFocus,
  }
}

export function DashboardShell() {
  const user = useAuthStore((s) => s.user)
  const facility = useAuthStore((s) => s.facility)

  const [quickQuery, setQuickQuery] = useState('')
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  const isOnline = useOnlineStatus()
  const shouldReduceMotion = useReducedMotion()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary', user?.id],
    queryFn: () => dashboardService.getSummary(user),
    enabled: Boolean(user),
  })

  const criticalBatchesQuery = useQuery({
    queryKey: ['header-critical-batches', user?.role, user?.facility_id],
    queryFn: async () => {
      const batches = await inventoryService.getBatches(
        user?.role === 'apoteker' ? user?.facility_id : null,
      )
      return batches.filter((b) => b.health_status === 'kritis').slice(0, 3)
    },
    enabled: Boolean(user),
  })

  const navGroups = ROLE_NAVIGATION[user?.role] || []
  const navItems = navGroups.flatMap((section) => section.items)
  const criticalCount = summaryQuery.data?.criticalCount || 0
  const activeRedistCount = summaryQuery.data?.activeRedistributions || 0
  const criticalItems = criticalBatchesQuery.data || []

  const badgeCounts =
    user?.role === 'admin_dinkes'
      ? { '/dinkes/command-center': criticalCount }
      : {
        '/apoteker/inventaris': criticalCount,
        '/apoteker/redistribusi': activeRedistCount,
      }

  const shell = buildShellTheme(user, facility)
  const pillTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }

  function handleResetSim() {
    resetSimulationDb()
    queryClient.invalidateQueries()
    toast.success('Data simulasi lokal dikembalikan ke kondisi awal.')
  }

  function navigateFromSearch(rawQuery) {
    const q = rawQuery.trim()
    if (!q) return
    if (user?.role === 'admin_dinkes') {
      navigate(`/dinkes/audit-logs?q=${encodeURIComponent(q)}`)
    } else {
      navigate(`/apoteker/inventaris?q=${encodeURIComponent(q)}`)
    }
  }

  function handleHeaderSearch(e) {
    e.preventDefault()
    if (!quickQuery.trim()) return
    navigateFromSearch(quickQuery)
    setQuickQuery('')
  }

  const actionProps = {
    shell,
    user,
    searchOpen,
    setSearchOpen,
    quickQuery,
    setQuickQuery,
    handleHeaderSearch,
    handleResetSim,
    alertsOpen,
    setAlertsOpen,
    criticalCount,
    activeRedistCount,
    criticalItems,
  }

  /* ============================================================================
   * Admin Dinkes & Apoteker Workspace: Horizontal Top Pill Navigation
   * ============================================================================ */
  return (
    <div className={cn(shell.scopeClass, 'flex min-h-screen flex-col text-ink', shell.canvasBg)}>
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <header className={cn('sticky top-0 z-30 border-b', shell.headerBg)}>
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-4 py-2 lg:gap-1.5 lg:px-3 xl:gap-4 xl:px-6">
          {/* Left: Light Identity BrandMark */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial sm:shrink-0 lg:shrink-0">
            <Link
              to={shell.homePath}
              aria-label={shell.homeAriaLabel}
              className={cn(
                'inline-flex min-h-[44px] shrink-0 items-center rounded-xl px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                shell.focusRing,
              )}
            >
              <BrandMark size="sm" subtitle={shell.subtitle} className="hidden sm:flex" />
              <BrandMark compact size="sm" className="sm:hidden" />
            </Link>
            <div className="min-w-0 sm:hidden">
              <div className="truncate font-heading text-sm font-semibold text-[#06076A]">
                {shell.mobileTitle}
              </div>
              <div
                className={cn(
                  'truncate font-mono text-[11px] font-medium',
                  shell.mobileSubtitleClass,
                )}
              >
                {shell.subtitle}
              </div>
            </div>
          </div>

          {/* Center: Horizontal Light Pill Switcher (lg+) */}
          <nav
            aria-label={shell.navAriaLabel}
            className={cn('hidden shrink-0 items-center gap-0.5 rounded-full border p-1 lg:flex xl:gap-1', shell.navBg)}
          >
            {navItems.map((item) => {
              const Icon = item.icon
              const badgeCount = badgeCounts?.[item.to] || 0
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'relative inline-flex min-h-[44px] items-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 xl:gap-2 xl:px-4 xl:text-sm',
                      shell.focusRing,
                      isActive ? cn('font-semibold', shell.activeText) : shell.inactiveText,
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId={shell.navLayoutId}
                          aria-hidden="true"
                          transition={pillTransition}
                          className={cn('absolute inset-0 rounded-full border', shell.activePill)}
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1 xl:gap-2">
                        <Icon
                          className={cn(
                            'size-4 shrink-0',
                            isActive ? shell.activeIcon : shell.inactiveIcon,
                          )}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <span className="whitespace-nowrap">{item.label}</span>
                        {badgeCount > 0 && (
                          <span
                            className={cn(
                              'rounded-full px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums leading-none',
                              isActive
                                ? 'border border-red-200 bg-white text-red-700'
                                : 'border border-red-200 bg-red-50 text-red-700',
                            )}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </span>
                    </>
                  )}
                </NavLink>
              )
            })}
          </nav>

          <HeaderActionCluster {...actionProps} />
        </div>
      </header>

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 border-b border-amber-500/40 bg-amber-50 px-4 py-2 text-xs font-medium text-status-warning sm:px-6"
        >
          <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2">
            <WifiOff className="size-4 shrink-0" aria-hidden="true" />
            <span>
              Koneksi terputus. Data yang sudah dimuat tetap ditampilkan dan akan disegarkan saat
              daring kembali.
            </span>
          </div>
        </div>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 overflow-x-clip px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:pb-10"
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
        items={navItems}
        badgeCounts={badgeCounts}
        ariaLabel={shell.dockAriaLabel}
        layoutId={shell.dockLayoutId}
        tone={shell.dockTone}
        className="lg:hidden"
      />
    </div>
  )
}
