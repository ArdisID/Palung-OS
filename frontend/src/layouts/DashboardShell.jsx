import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  Check,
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
import { QUICK_SWITCH_ROLES } from '@/lib/avatarThemes'
import {
  authService,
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
          <Bell className="size-4" aria-hidden="true" />
          {criticalCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-status-critical font-mono text-[10px] font-bold text-white">
              {criticalCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 max-w-[calc(100vw-1.5rem)] rounded-3xl border-slate-200/80 p-4 shadow-float-lg"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-sm font-bold text-ink">
              Peringatan Operasional
            </span>
            <Badge variant={criticalCount > 0 ? 'critical' : 'safe'}>
              {criticalCount} Kritis
            </Badge>
          </div>

          <p className="text-xs text-ink-muted">
            Terdapat {criticalCount} batch berstatus Kritis (DOI &le; 7 hari) dan{' '}
            {activeRedistCount} redistribusi aktif dalam pantauan.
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
                    <div className="truncate font-semibold text-ink">
                      {batch.medicine?.generic_name}
                    </div>
                    <div className="truncate font-mono text-[11px] text-ink-muted">
                      {batch.batch_number} &middot;{' '}
                      {batch.facility?.name?.replace('Puskesmas ', '')}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-bold text-status-critical">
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
              'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white transition-colors',
              ctaClass,
            )}
          >
            <AlertTriangle className="size-3.5 text-white/90" aria-hidden="true" />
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
  switcherOpen,
  setSwitcherOpen,
  handleQuickSwitch,
  handleResetSim,
  alertsOpen,
  setAlertsOpen,
  criticalCount,
  activeRedistCount,
  criticalItems,
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5 lg:gap-1 xl:gap-2">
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
            <Search className="size-4" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-80 max-w-[calc(100vw-1.5rem)] rounded-3xl border-slate-200/90 bg-white p-3.5 shadow-float-lg"
        >
          <form
            onSubmit={(e) => {
              handleHeaderSearch(e)
              setSearchOpen(false)
            }}
            className="flex flex-col gap-2"
          >
            <label htmlFor="workspace-header-search" className="text-xs font-semibold text-ink">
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
                  'min-h-[44px] flex-1 rounded-full border border-slate-200 bg-[#F6F7F9] px-3.5 text-xs text-ink placeholder:text-slate-500',
                  shell.inputFocus,
                )}
              />
              <Button
                type="submit"
                className={cn('min-h-[44px] rounded-full px-4 text-xs font-semibold', shell.primaryBtn)}
              >
                Cari
              </Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>

      {USE_MOCK && (
        <Popover open={switcherOpen} onOpenChange={setSwitcherOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Quick Switcher Role Simulasi"
              aria-expanded={switcherOpen}
              className={cn(
                'inline-flex size-11 max-w-[92px] items-center justify-center gap-1.5 rounded-full border text-xs font-semibold transition-colors sm:w-auto sm:px-3 sm:py-1.5 lg:size-11 lg:px-0 xl:w-auto xl:px-3',
                shell.switcherBtn,
              )}
            >
              <ArrowLeftRight className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden truncate sm:inline lg:hidden xl:inline">Role</span>
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-72 max-w-[calc(100vw-1.5rem)] rounded-3xl border-slate-200/90 bg-white p-4 shadow-float-lg"
          >
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase tracking-wider text-slate-600">
                  Quick Switcher Role
                </span>
                <span className="rounded-full border border-slate-200 bg-[#F6F7F9] px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                  SIMULASI
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                {QUICK_SWITCH_ROLES.map((item) => {
                  const isCurrent = user?.id === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false)
                        handleQuickSwitch(item.id, item.home)
                      }}
                      className={cn(
                        'flex min-h-[44px] items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left text-xs font-semibold transition-colors',
                        isCurrent
                          ? shell.switcherItemActive
                          : 'border-slate-200/80 bg-[#F6F7F9]/70 text-ink hover:bg-white',
                      )}
                    >
                      <span className="truncate">{item.label}</span>
                      {isCurrent && (
                        <Check
                          className={cn('size-3.5 shrink-0', shell.switcherCheck)}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  )
                })}
              </div>

              <Button
                variant="outline"
                onClick={() => {
                  setSwitcherOpen(false)
                  handleResetSim()
                }}
                className={cn(
                  'min-h-[44px] w-full rounded-full border-slate-200 bg-white px-4 text-xs font-semibold text-ink md:hidden',
                  shell.iconHover,
                )}
              >
                <RotateCcw aria-hidden="true" />
                <span>Reset Simulasi</span>
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}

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
              <RotateCcw aria-hidden="true" />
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
      canvasBg: 'bg-[#F6F7F9]',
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
      searchPrompt: 'Cari Log Audit atau Referensi Transfer',
      searchPlaceholder: 'Contoh: REDIST, Hendra...',
      activePill: 'border-[#0B1120] bg-[#0B1120] shadow-sm',
      activeText: 'text-white',
      activeIcon: 'text-white',
      mobileSubtitleClass: 'text-[#16324F]',
      focusRing: 'focus-visible:ring-[#16324F]',
      iconHover: 'hover:border-blue-200 hover:bg-[#EFF6FF]/80 hover:text-[#16324F]',
      switcherBtn: 'border-blue-200/80 bg-[#EFF6FF]/90 text-[#16324F] hover:bg-[#DBEAFE]/70',
      switcherItemActive: 'border-blue-200/90 bg-[#EFF6FF] text-[#16324F]',
      switcherCheck: 'text-[#1D4ED8]',
      primaryBtn: 'border-[#0B1120] bg-[#0B1120] text-white hover:bg-slate-800',
      inputFocus: 'focus:border-[#16324F] focus:bg-white',
    }
  }

  const theme = getApotekerTheme(user)
  return {
    scopeClass: theme.isSurplus ? 'apoteker-sky-scope' : 'apoteker-lime-scope',
    canvasBg: 'bg-[#F9FAFB]',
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
    searchPlaceholder: 'Contoh: Amoxicillin, TLG-...',
    activePill: cn(theme.navActivePill, 'shadow-sm'),
    activeText: 'text-[#0F172A]',
    activeIcon: 'text-[#0F172A]',
    mobileSubtitleClass: 'text-slate-600',
    focusRing: theme.focusRing,
    iconHover: theme.outlineHover,
    switcherBtn: cn(theme.pillBorder, theme.pillBg, theme.pillText),
    switcherItemActive: cn(theme.pillBorder, theme.pillBg, theme.pillText),
    switcherCheck: 'text-[#0F172A]',
    primaryBtn: theme.solidBtn,
    inputFocus: theme.inputFocus,
  }
}

export function DashboardShell() {
  const user = useAuthStore((s) => s.user)
  const facility = useAuthStore((s) => s.facility)
  const setSession = useAuthStore((s) => s.setSession)

  const [quickQuery, setQuickQuery] = useState('')
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [switcherOpen, setSwitcherOpen] = useState(false)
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
    : { type: 'spring', stiffness: 460, damping: 34, mass: 0.7 }

  function handleResetSim() {
    resetSimulationDb()
    queryClient.invalidateQueries()
    toast.success('Data simulasi lokal dikembalikan ke kondisi awal.')
  }

  async function handleQuickSwitch(roleId, homePath) {
    try {
      const session = await authService.loginDemo(roleId)
      setSession(session)
      toast.success(`Beralih ke ${session.user.name}`)
      navigate(homePath, { replace: true })
    } catch (err) {
      toast.error(err.message || 'Gagal mengganti role.')
    }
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
    switcherOpen,
    setSwitcherOpen,
    handleQuickSwitch,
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

      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-4 py-2.5 lg:gap-1.5 lg:px-3 xl:gap-4 xl:px-6">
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
              <div className="truncate font-heading text-sm font-bold text-ink">
                {shell.mobileTitle}
              </div>
              <div
                className={cn(
                  'truncate font-mono text-[10px] font-medium',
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
            className="hidden shrink-0 items-center gap-0.5 rounded-full border border-slate-200/80 bg-[#F1F5F9] p-1 lg:flex"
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
                      isActive ? cn('font-semibold', shell.activeText) : 'text-slate-600 hover:text-ink',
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
                            isActive ? shell.activeIcon : 'text-slate-500',
                          )}
                          aria-hidden="true"
                        />
                        <span className="whitespace-nowrap">{item.label}</span>
                        {badgeCount > 0 && (
                          <span
                            className={cn(
                              'rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums',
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
