import { motion, useReducedMotion } from 'framer-motion'
import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { WorkspaceLoader } from '@/components/ui/WorkspaceLoader'
import { LoginPage } from '@/features/auth/LoginPage'
import { LandingPage } from '@/features/landing/LandingPage'
import { DashboardShell } from '@/layouts/DashboardShell'
import { KurirLayout } from '@/layouts/KurirLayout'
import { useAuthStore } from '@/stores/useAuthStore'

const CommandCenterPage = lazy(() =>
  import('@/features/dashboard/CommandCenterPage').then((m) => ({
    default: m.CommandCenterPage,
  })),
)
const AuditLogsPage = lazy(() =>
  import('@/features/dashboard/AuditLogsPage').then((m) => ({
    default: m.AuditLogsPage,
  })),
)
const MasterDataPage = lazy(() =>
  import('@/features/dashboard/MasterDataPage').then((m) => ({
    default: m.MasterDataPage,
  })),
)
const InventoryPage = lazy(() =>
  import('@/features/inventory/InventoryPage').then((m) => ({
    default: m.InventoryPage,
  })),
)
const OcrScanPage = lazy(() =>
  import('@/features/inventory/OcrScanPage').then((m) => ({
    default: m.OcrScanPage,
  })),
)
const RedistributionPage = lazy(() =>
  import('@/features/redistribution/RedistributionPage').then((m) => ({
    default: m.RedistributionPage,
  })),
)
const CourierTasksPage = lazy(() =>
  import('@/features/courier/CourierTasksPage').then((m) => ({
    default: m.CourierTasksPage,
  })),
)
const CourierHistoryPage = lazy(() =>
  import('@/features/courier/CourierHistoryPage').then((m) => ({
    default: m.CourierHistoryPage,
  })),
)

function getHomePath(role) {
  if (role === 'admin_dinkes') return '/dinkes/command-center'
  if (role === 'apoteker') return '/apoteker/inventaris'
  if (role === 'kurir') return '/kurir/tugas'
  return '/login'
}

function ProtectedRoute({ allowedRoles, children }) {
  const token = useAuthStore((s) => s.token)
  const user = useAuthStore((s) => s.user)

  if (!token || !user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePath(user.role)} replace />
  }

  return children
}

function PublicRouteTransition({ children }) {
  const { pathname } = useLocation()
  const shouldReduceMotion = useReducedMotion()

  return (
    <motion.div
      key={pathname}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }
      }
    >
      {children}
    </motion.div>
  )
}

function RootEntry() {
  const token = useAuthStore((s) => s.token)
  const user = useAuthStore((s) => s.user)

  if (token && user) {
    return <Navigate to={getHomePath(user.role)} replace />
  }

  return (
    <PublicRouteTransition>
      <LandingPage />
    </PublicRouteTransition>
  )
}

function RouteView({ children, label = 'Menyiapkan ruang kerja...' }) {
  return <Suspense fallback={<WorkspaceLoader label={label} />}>{children}</Suspense>
}

function RouteProgressIndicator() {
  const { pathname } = useLocation()
  const shouldReduceMotion = useReducedMotion()

  if (shouldReduceMotion) return null

  return (
    <motion.div
      key={pathname}
      aria-hidden="true"
      data-testid="route-progress-indicator"
      initial={{ scaleX: 0, opacity: 0.95 }}
      animate={{ scaleX: [0, 0.72, 1], opacity: [0.95, 0.95, 0] }}
      transition={{ duration: 0.4, times: [0, 0.55, 1], ease: [0.22, 1, 0.36, 1] }}
      style={{ transformOrigin: 'left' }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-[#002CF3]"
    />
  )
}

function ScrollToTopOnRouteChange() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <RouteProgressIndicator />
      <ScrollToTopOnRouteChange />
      <Routes>
        <Route path="/" element={<RootEntry />} />
        <Route
          path="/login"
          element={
            <PublicRouteTransition>
              <LoginPage />
            </PublicRouteTransition>
          }
        />

        {/* Admin Dinas Kesehatan */}
        <Route
          path="/dinkes"
          element={
            <ProtectedRoute allowedRoles={['admin_dinkes']}>
              <DashboardShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="command-center" replace />} />
          <Route
            path="command-center"
            element={
              <RouteView label="Menyiapkan Command Center...">
                <CommandCenterPage />
              </RouteView>
            }
          />
          <Route
            path="audit-logs"
            element={
              <RouteView label="Memuat Audit Trail...">
                <AuditLogsPage />
              </RouteView>
            }
          />
          <Route
            path="master-data"
            element={
              <RouteView label="Memuat Master Data...">
                <MasterDataPage />
              </RouteView>
            }
          />
        </Route>

        {/* Apoteker Puskesmas */}
        <Route
          path="/apoteker"
          element={
            <ProtectedRoute allowedRoles={['apoteker']}>
              <DashboardShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="inventaris" replace />} />
          <Route
            path="inventaris"
            element={
              <RouteView label="Menyiapkan Inventaris Batch...">
                <InventoryPage />
              </RouteView>
            }
          />
          <Route
            path="ocr-scan"
            element={
              <RouteView label="Memuat Pemindai OCR...">
                <OcrScanPage />
              </RouteView>
            }
          />
          <Route
            path="redistribusi"
            element={
              <RouteView label="Memuat Panel Redistribusi...">
                <RedistributionPage />
              </RouteView>
            }
          />
        </Route>

        {/* Kurir Logistik (Mobile-First) */}
        <Route
          path="/kurir"
          element={
            <ProtectedRoute allowedRoles={['kurir']}>
              <KurirLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="tugas" replace />} />
          <Route
            path="tugas"
            element={
              <RouteView label="Memuat Tugas Pengiriman...">
                <CourierTasksPage />
              </RouteView>
            }
          />
          <Route
            path="riwayat"
            element={
              <RouteView label="Memuat Riwayat Serah Terima...">
                <CourierHistoryPage />
              </RouteView>
            }
          />
        </Route>

        <Route path="*" element={<RootEntry />} />
      </Routes>
    </BrowserRouter>
  )
}
