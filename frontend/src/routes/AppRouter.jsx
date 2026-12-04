import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { LoadingState } from '@/components/ui/StateView'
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

function RootEntry() {
  const token = useAuthStore((s) => s.token)
  const user = useAuthStore((s) => s.user)

  if (token && user) {
    return <Navigate to={getHomePath(user.role)} replace />
  }

  return <LandingPage />
}

function RouteView({ children }) {
  return <Suspense fallback={<LoadingState label="Memuat halaman..." />}>{children}</Suspense>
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
      <ScrollToTopOnRouteChange />
      <Routes>
        <Route path="/" element={<RootEntry />} />
        <Route path="/login" element={<LoginPage />} />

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
              <RouteView>
                <CommandCenterPage />
              </RouteView>
            }
          />
          <Route
            path="audit-logs"
            element={
              <RouteView>
                <AuditLogsPage />
              </RouteView>
            }
          />
          <Route
            path="master-data"
            element={
              <RouteView>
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
              <RouteView>
                <InventoryPage />
              </RouteView>
            }
          />
          <Route
            path="ocr-scan"
            element={
              <RouteView>
                <OcrScanPage />
              </RouteView>
            }
          />
          <Route
            path="redistribusi"
            element={
              <RouteView>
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
              <RouteView>
                <CourierTasksPage />
              </RouteView>
            }
          />
          <Route
            path="riwayat"
            element={
              <RouteView>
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
