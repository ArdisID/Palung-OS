import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  LogIn,
  PackageCheck,
  ShieldCheck,
  Truck,
  UserCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import medicalLoginIllustration from '@/assets/medical-login-illustration.jpg'
import { Badge } from '@/components/ui/badge'
import { BrandMark } from '@/components/ui/BrandMark'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { authService, publicService, USE_MOCK } from '@/lib/serviceAdapter'
import { cn } from '@/lib/utils'
import { INITIAL_SEED } from '@/mock/seedData'
import { useAuthStore } from '@/stores/useAuthStore'

const loginSchema = z.object({
  email: z.string().email('Masukkan format email yang valid.'),
  password: z.string().min(4, 'Kata sandi minimal 4 karakter.'),
})

const DEMO_ACCOUNTS = [
  {
    id: 1,
    buttonLabel: 'Admin Dinkes',
    email: 'dinkes@palung.local',
    facilityLabel: 'DKK Semarang',
    iconClass: 'bg-blue-50 text-[#1D4ED8]',
    Icon: Building2,
  },
  {
    id: 2,
    buttonLabel: 'Apoteker (Defisit)',
    email: 'apoteker.tlogosari@palung.local',
    facilityLabel: 'Pkm. Tlogosari',
    iconClass: 'bg-[#F4FFD0] text-[#0F766E]',
    Icon: UserCheck,
  },
  {
    id: 3,
    buttonLabel: 'Apoteker (Donor)',
    email: 'apoteker.banyumanik@palung.local',
    facilityLabel: 'Pkm. Banyumanik',
    iconClass: 'bg-sky-50 text-[#0369A1]',
    Icon: PackageCheck,
  },
  {
    id: 4,
    buttonLabel: 'Kurir Logistik',
    email: 'kurir@palung.local',
    facilityLabel: 'Pengantaran',
    iconClass: 'bg-slate-100 text-[#0B1120]',
    Icon: Truck,
  },
]

const AUTH_SUMMARY = {
  puskesmasCount: INITIAL_SEED.facilities.filter((f) => f.type === 'puskesmas').length,
  batchCount: INITIAL_SEED.medicineBatches.length,
}

function getDefaultRouteForRole(role) {
  if (role === 'admin_dinkes') return '/dinkes/command-center'
  if (role === 'apoteker') return '/apoteker/inventaris'
  if (role === 'kurir') return '/kurir/tugas'
  return '/login'
}

export function LoginPage() {
  const token = useAuthStore((s) => s.token)
  const existingUser = useAuthStore((s) => s.user)
  const setSession = useAuthStore((s) => s.setSession)
  const navigate = useNavigate()

  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [authSummary, setAuthSummary] = useState(AUTH_SUMMARY)

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    publicService
      .getOverview()
      .then((data) => {
        if (active && data) {
          setAuthSummary({
            puskesmasCount: (data.facilities || []).filter((f) => f.type === 'puskesmas').length,
            batchCount: (data.medicineBatches || []).length,
          })
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const {
    register,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  if (token && existingUser) {
    return <Navigate to={getDefaultRouteForRole(existingUser.role)} replace />
  }

  async function onSubmit(values) {
    setSubmitting(true)
    setFormError(null)
    try {
      const session = await authService.login(values)
      setSession(session)
      toast.success(`Masuk sebagai ${session.user.name}`)
      navigate(getDefaultRouteForRole(session.user.role), { replace: true })
    } catch (err) {
      setFormError(err.message || 'Gagal masuk. Periksa kredensial Anda.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDemoLogin(userId) {
    setSubmitting(true)
    setFormError(null)
    try {
      const session = await authService.loginDemo(userId)
      setSession(session)
      toast.success(`Sesi simulasi aktif: ${session.user.name}`)
      navigate(getDefaultRouteForRole(session.user.role), { replace: true })
    } catch (err) {
      toast.error(err.message || 'Gagal memuat akun simulasi.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleFillAccount(email) {
    setFormError(null)
    clearErrors()
    setValue('email', email, { shouldValidate: true })
    setValue('password', 'palung2027', { shouldValidate: true })
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-x-clip bg-[#F6F7F9] text-ink sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <a href="#login-form-panel" className="skip-link">
        Lewati ke formulir masuk
      </a>

      {/* Subtle minimalist backdrop geometry */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 -top-24 size-80 rounded-full bg-slate-200/45 blur-3xl" />
        <div className="absolute -bottom-28 -right-20 size-96 rounded-full bg-sky-100/50 blur-3xl" />
      </div>

      {/* Centered White Card */}
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-between overflow-hidden bg-white sm:min-h-0 sm:rounded-[28px] sm:border sm:border-slate-200/80 sm:shadow-card">
        {/* Mini Header Inside White Card (No Sign-Up Menu) */}
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 sm:px-9 lg:px-10">
          <Link
            to="/"
            aria-label="PALUNG-OS Beranda"
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1120] focus-visible:ring-offset-2"
          >
            <BrandMark size="sm" subtitle="Tata Kelola Obat" />
          </Link>

          <nav aria-label="Navigasi halaman masuk" className="flex items-center gap-1.5 sm:gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center rounded-full px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#0B1120] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15"
            >
              Beranda
            </Link>
            <Link
              to="/#dokumentasi-sop"
              className="hidden min-h-[44px] items-center rounded-full px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#0B1120] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15 sm:inline-flex"
            >
              Dokumentasi SOP
            </Link>
            <Badge
              variant="outline"
              className="hidden border-slate-200/80 bg-[#F8FAFC] px-3 py-1 font-mono text-[11px] font-semibold text-slate-700 md:inline-flex"
            >
              <span>{USE_MOCK ? 'Simulasi: Dinkes Kab/Kota' : 'Terhubung: Dinkes API'}</span>
            </Badge>
          </nav>
        </header>

        {/* 2-Column Body: Left Form (5 cols) + Right Medical Illustration (7 cols) */}
        <main
          id="login-form-panel"
          tabIndex={-1}
          className="grid flex-1 items-center gap-6 px-5 py-6 sm:px-9 sm:py-8 lg:grid-cols-12 lg:gap-8 lg:px-10 lg:py-9"
        >
          <section className="flex flex-col lg:col-span-5" aria-label="Formulir masuk sistem">
            <div className="mb-2 flex items-center gap-2 md:hidden">
              <Badge
                variant="outline"
                className="border-slate-200/80 bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700"
              >
                <span>{USE_MOCK ? 'Simulasi: Dinkes Kab/Kota' : 'API Dinkes Aktif'}</span>
              </Badge>
            </div>

            <h1 className="font-heading text-2xl font-bold leading-tight tracking-[-0.02em] text-ink sm:text-[26px]">
              Masuk ke Jaringan Farmasi Puskesmas
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Portal distribusi obat dan verifikasi stok antar-Puskesmas untuk Admin Dinkes,
              Apoteker, dan Kurir.
            </p>

            {formError && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-status-critical"
              >
                {formError}
              </div>
            )}

            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="mt-5 flex flex-col gap-3.5"
            >
              <FormField
                id="login-email"
                type="email"
                label="Email Akun"
                placeholder="dinkes@palung.local"
                autoComplete="username"
                inputClassName="border-slate-200 bg-[#F6F7F9]/75 focus:border-[#0B1120] focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus-visible:outline-none"
                error={errors.email?.message}
                {...register('email')}
              />

              <FormField
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                label="Kata Sandi"
                placeholder="Minimal 4 karakter"
                autoComplete="current-password"
                inputClassName="border-slate-200 bg-[#F6F7F9]/75 focus:border-[#0B1120] focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus-visible:outline-none"
                error={errors.password?.message}
                endAdornment={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="flex size-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-mist hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                }
                {...register('password')}
              />

              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="mt-1 min-h-[48px] w-full rounded-full border-[#0B1120] bg-[#0B1120] font-semibold text-white shadow-sm hover:border-slate-800 hover:bg-slate-800 active:bg-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1120] focus-visible:ring-offset-2"
              >
                <LogIn data-icon="inline-start" aria-hidden="true" />
                <span>{submitting ? 'Memverifikasi...' : 'Masuk ke Sistem'}</span>
              </Button>
            </form>

            {/* Closed-Access Security Notice (Strict No-Sign-Up Policy) */}
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-3 text-xs leading-relaxed text-slate-700">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-[#0F766E]"
                aria-hidden="true"
              />
              <span>
                Akses tertutup khusus personil faskes terdaftar. Penambahan akun baru dan reset
                sandi hanya dikelola Admin Dinas Kesehatan.
              </span>
            </div>
          </section>

          {/* Right Column: Medical Team Illustration */}
          <div className="hidden items-center justify-center lg:col-span-7 lg:flex">
            <img
              src={medicalLoginIllustration}
              alt="Ilustrasi petugas farmasi dan tenaga kesehatan Puskesmas berkoordinasi di loket pelayanan obat"
              className="h-auto w-full max-w-[500px] object-contain"
            />
          </div>
        </main>

        {/* Bottom Quick-Akses Bar for Demo Roles */}
        <section
          aria-label="Akses cepat akun demo"
          className="border-t border-slate-200/70 bg-[#F6F7F9] px-5 py-4 sm:px-9 lg:px-10"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-sm font-bold text-ink">
                {USE_MOCK ? 'Akses Cepat Simulasi Juri' : 'Akses Cepat Akun Demo'}
              </h2>
              <p className="text-xs text-slate-600">
                Masuk 1 klik per peran atau isi email ke formulir (sandi: palung2027).
              </p>
            </div>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-xs font-semibold text-slate-700">
              {authSummary.puskesmasCount} PKM &middot; {authSummary.batchCount} Batch
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.Icon
              return (
                <div
                  key={acc.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white px-2.5 py-1.5 shadow-card transition-colors hover:border-slate-300 hover:bg-[#F8FAFC]"
                >
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoLogin(acc.id)}
                    aria-label={acc.buttonLabel}
                    className="group flex min-h-[44px] items-center justify-between gap-1.5 rounded-xl px-1.5 text-left font-heading text-xs font-bold text-ink transition-colors hover:text-[#0B1120] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15 disabled:opacity-60"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          'inline-flex size-7 shrink-0 items-center justify-center rounded-lg',
                          acc.iconClass,
                        )}
                      >
                        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                      </span>
                      <span className="truncate">{acc.buttonLabel}</span>
                    </span>
                    <ArrowRight
                      className="size-3.5 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0B1120]"
                      aria-hidden="true"
                    />
                  </button>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pl-1.5 text-xs">
                    <span className="truncate font-mono text-[11px] text-slate-600" title={acc.email}>
                      {acc.facilityLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleFillAccount(acc.email)}
                      className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg px-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#0B1120] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15"
                    >
                      Isi Form
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
