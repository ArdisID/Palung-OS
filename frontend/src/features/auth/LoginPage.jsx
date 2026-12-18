import { zodResolver } from '@hookform/resolvers/zod'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { BrandMark } from '@/components/ui/BrandMark'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Modal } from '@/components/ui/Modal'
import { authService } from '@/lib/serviceAdapter'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/useAuthStore'

const loginSchema = z.object({
  email: z.string().email('Masukkan format email yang valid.'),
  password: z.string().min(4, 'Kata sandi minimal 4 karakter.'),
})

const CHOREO_EASE = [0.22, 1, 0.36, 1]

function getDefaultRouteForRole(role) {
  if (role === 'admin_dinkes') return '/dinkes/command-center'
  if (role === 'apoteker') return '/apoteker/inventaris'
  if (role === 'kurir') return '/kurir/tugas'
  return '/login'
}

function extractErrorMessage(err, fallback) {
  const validationErrors = err?.response?.data?.errors
  if (validationErrors && typeof validationErrors === 'object') {
    const first = Object.values(validationErrors).flat()[0]
    if (typeof first === 'string' && first) return first
  }
  return err?.message || fallback
}

export function LoginPage() {
  const token = useAuthStore((s) => s.token)
  const existingUser = useAuthStore((s) => s.user)
  const setSession = useAuthStore((s) => s.setSession)
  const navigate = useNavigate()
  const shouldReduceMotion = useReducedMotion()

  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotStep, setForgotStep] = useState('request')
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotCode, setForgotCode] = useState('')
  const [forgotPassword, setForgotPassword] = useState('')
  const [forgotPasswordConfirm, setForgotPasswordConfirm] = useState('')
  const [showForgotPassword, setShowForgotPassword] = useState(false)
  const [forgotLoading, setForgotLoading] = useState(false)
  const [forgotError, setForgotError] = useState(null)
  const [devResetCode, setDevResetCode] = useState(null)
  const [expiresInMinutes, setExpiresInMinutes] = useState(15)
  const [isPointerFineDesktop, setIsPointerFineDesktop] = useState(() => {
    if (typeof window === 'undefined') return false
    return (
      window.matchMedia('(pointer: fine)').matches &&
      window.matchMedia('(min-width: 1024px)').matches
    )
  })

  const tiltXRaw = useMotionValue(0)
  const tiltYRaw = useMotionValue(0)
  const shiftXRaw = useMotionValue(0)
  const shiftYRaw = useMotionValue(0)

  const smoothTiltX = useSpring(tiltXRaw, { stiffness: 180, damping: 24, mass: 0.4 })
  const smoothTiltY = useSpring(tiltYRaw, { stiffness: 180, damping: 24, mass: 0.4 })
  const smoothShiftX = useSpring(shiftXRaw, { stiffness: 160, damping: 24, mass: 0.4 })
  const smoothShiftY = useSpring(shiftYRaw, { stiffness: 160, damping: 24, mass: 0.4 })

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const pointerQuery = window.matchMedia('(pointer: fine)')
    const desktopQuery = window.matchMedia('(min-width: 1024px)')
    const handleChange = () => {
      setIsPointerFineDesktop(pointerQuery.matches && desktopQuery.matches)
    }
    pointerQuery.addEventListener('change', handleChange)
    desktopQuery.addEventListener('change', handleChange)
    return () => {
      pointerQuery.removeEventListener('change', handleChange)
      desktopQuery.removeEventListener('change', handleChange)
    }
  }, [])

  const enableDesktopTilt = Boolean(!shouldReduceMotion && isPointerFineDesktop)

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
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
      setFormError(extractErrorMessage(err, 'Gagal masuk. Periksa kredensial Anda.'))
    } finally {
      setSubmitting(false)
    }
  }

  function handleOpenForgotModal() {
    const prefilledEmail = getValues('email')?.trim() || ''
    setForgotEmail(prefilledEmail)
    setForgotStep('request')
    setForgotCode('')
    setForgotPassword('')
    setForgotPasswordConfirm('')
    setShowForgotPassword(false)
    setForgotError(null)
    setDevResetCode(null)
    setExpiresInMinutes(15)
    setForgotOpen(true)
  }

  async function handleRequestResetCode(event) {
    event?.preventDefault()
    const normalized = forgotEmail.trim()
    if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setForgotError('Masukkan alamat email dinas yang valid terlebih dahulu.')
      return
    }

    setForgotLoading(true)
    setForgotError(null)
    try {
      const res = await authService.forgotPassword({ email: normalized })
      setForgotEmail(res?.email || normalized)
      setDevResetCode(res?.dev_reset_code || null)
      setExpiresInMinutes(res?.expires_in_minutes || 15)
      setForgotStep('reset')
      toast.success(res?.message || 'Kode verifikasi berhasil dibuat.')
    } catch (err) {
      setForgotError(extractErrorMessage(err, 'Gagal memproses permintaan reset kata sandi.'))
    } finally {
      setForgotLoading(false)
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault()
    const cleanedCode = forgotCode.trim()
    if (cleanedCode.length !== 6) {
      setForgotError('Kode verifikasi harus terdiri dari 6 digit.')
      return
    }
    if (forgotPassword.length < 8) {
      setForgotError('Kata sandi baru minimal 8 karakter.')
      return
    }
    if (forgotPassword !== forgotPasswordConfirm) {
      setForgotError('Konfirmasi kata sandi baru tidak cocok.')
      return
    }

    setForgotLoading(true)
    setForgotError(null)
    try {
      const res = await authService.resetPassword({
        email: forgotEmail.trim(),
        code: cleanedCode,
        password: forgotPassword,
        password_confirmation: forgotPasswordConfirm,
      })
      setValue('email', forgotEmail.trim(), { shouldValidate: true })
      setValue('password', '')
      setForgotOpen(false)
      setForgotCode('')
      setForgotPassword('')
      setForgotPasswordConfirm('')
      setDevResetCode(null)
      toast.success(res?.message || 'Kata sandi berhasil diperbarui.')
    } catch (err) {
      setForgotError(extractErrorMessage(err, 'Gagal menyimpan kata sandi baru.'))
    } finally {
      setForgotLoading(false)
    }
  }

  function handleSplashPointerMove(event) {
    if (!enableDesktopTilt) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = (event.clientX - rect.left) / rect.width - 0.5
    const ny = (event.clientY - rect.top) / rect.height - 0.5
    tiltYRaw.set(nx * 6)
    tiltXRaw.set(-ny * 6)
    shiftXRaw.set(nx * 12)
    shiftYRaw.set(ny * 12)
  }

  function handleSplashPointerLeave() {
    tiltXRaw.set(0)
    tiltYRaw.set(0)
    shiftXRaw.set(0)
    shiftYRaw.set(0)
  }

  const splashTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.34, ease: CHOREO_EASE }

  const makeStaggerItem = (stepIndex) => {
    if (shouldReduceMotion) {
      return {
        initial: false,
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0 },
      }
    }
    return {
      initial: { opacity: 0, y: 10 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0.24, delay: Math.min(0.18, stepIndex * 0.045), ease: CHOREO_EASE },
    }
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-white text-[#06076A] lg:items-center lg:justify-center lg:bg-[#F4F7FF] lg:px-8 lg:py-10">
      <a href="#login-form-panel" className="skip-link">
        Lewati ke formulir masuk
      </a>

      <div className="flex w-full flex-1 flex-col overflow-hidden bg-white lg:mx-auto lg:min-h-[640px] lg:max-w-[1040px] lg:flex-none lg:grid lg:grid-cols-12 lg:rounded-[32px] lg:border lg:border-[#DCE6FA] lg:shadow-[0_24px_64px_rgba(37,99,235,0.10)]">
        {/* Left Splash Panel (Desktop lg+) with Subtle 3D CSS Perspective Depth */}
        <aside
          aria-label="Identitas portal PALUNG-OS"
          onMouseMove={handleSplashPointerMove}
          onMouseLeave={handleSplashPointerLeave}
          className="relative hidden overflow-hidden bg-gradient-to-br from-[#5B8DEF] via-[#346BF5] to-[#1D4ED8] text-white lg:col-span-5 lg:flex"
        >
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={splashTransition}
            style={
              enableDesktopTilt
                ? {
                    rotateX: smoothTiltX,
                    rotateY: smoothTiltY,
                    transformPerspective: 1000,
                  }
                : undefined
            }
            className="relative flex h-full w-full flex-col items-center justify-center p-10 will-change-transform"
          >
            {/* Concentric translucent geometric rings with parallax shift */}
            <motion.div
              aria-hidden="true"
              style={enableDesktopTilt ? { x: smoothShiftX, y: smoothShiftY } : undefined}
              className="pointer-events-none absolute -right-28 -top-28 size-[340px]"
            >
              <motion.div
                animate={
                  shouldReduceMotion
                    ? undefined
                    : { x: [0, 8, 0], y: [0, -10, 0] }
                }
                transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
                className="size-full rounded-full border-[36px] border-white/[0.08]"
              />
            </motion.div>

            <motion.div
              aria-hidden="true"
              style={enableDesktopTilt ? { x: smoothShiftX, y: smoothShiftY } : undefined}
              className="pointer-events-none absolute -bottom-36 -left-32 size-[400px]"
            >
              <motion.div
                animate={
                  shouldReduceMotion
                    ? undefined
                    : { x: [0, -8, 0], y: [0, 10, 0] }
                }
                transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
                className="size-full rounded-full border-[36px] border-white/[0.08]"
              />
            </motion.div>

            <motion.div
              aria-hidden="true"
              style={enableDesktopTilt ? { x: smoothShiftX, y: smoothShiftY } : undefined}
              className="pointer-events-none absolute -bottom-20 -left-16 size-[240px] rounded-full border-[24px] border-white/[0.06]"
            />

            <motion.div
              style={enableDesktopTilt ? { x: smoothShiftX, y: smoothShiftY } : undefined}
              className="relative z-10 flex max-w-[280px] flex-col items-center text-center"
            >
              <Link
                to="/"
                aria-label="PALUNG-OS Beranda"
                className="inline-flex min-h-[44px] items-center justify-center rounded-2xl px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1D4ED8]"
              >
                <BrandMark size="lg" tone="dark" />
              </Link>
              <p className="mt-5 text-sm leading-relaxed text-white">
                Tata kelola redistribusi stok obat antar-Puskesmas yang terukur dan akuntabel.
              </p>
            </motion.div>
          </motion.div>
        </aside>

        {/* Right Form Panel (Desktop lg+) & Full-Screen Mobile (< lg) */}
        <main
          id="login-form-panel"
          tabIndex={-1}
          className="relative flex flex-1 flex-col bg-gradient-to-b from-[#DCE9FF]/80 via-[#F1F6FF]/55 via-35% to-white px-5 pb-8 pt-4 sm:px-10 sm:py-8 lg:col-span-7 lg:px-12 lg:py-9"
        >
          {/* Thin Top Return Bar */}
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-sm font-medium text-[#35449F] transition-colors hover:text-[#002CF3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
          </div>

          {/* Centered Doctolib-inspired Form with Staggered Choreography */}
          <section
            aria-label="Formulir masuk sistem"
            className="mx-auto my-auto w-full max-w-[380px] py-4 sm:py-6"
          >
            <motion.div {...makeStaggerItem(0)}>
              {/* Mobile-only centered BrandMark */}
              <div className="mb-5 flex justify-center lg:hidden">
                <Link
                  to="/"
                  aria-label="PALUNG-OS Beranda"
                  className="inline-flex min-h-[44px] items-center rounded-xl px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <BrandMark size="sm" />
                </Link>
              </div>

              <h1 className="text-center font-display text-[26px] font-bold tracking-[-0.025em] text-[#06076A] sm:text-[30px]">
                Selamat Datang Kembali
              </h1>
              <p className="mt-1.5 text-center text-sm text-[#504B66]">
                Masuk dengan akun faskes resmi Dinas Kesehatan.
              </p>
            </motion.div>

            {formError && (
              <div
                role="alert"
                className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-status-critical"
              >
                {formError}
              </div>
            )}

            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="mt-7 flex flex-col gap-4"
            >
              <motion.div {...makeStaggerItem(1)}>
                <FormField
                  id="login-email"
                  type="email"
                  label="Email Akun"
                  placeholder="nama@dinkes.palung.local"
                  autoComplete="username"
                  startAdornment={<Mail className="size-4 text-[#504B66]" aria-hidden="true" />}
                  inputClassName={cn(
                    'min-h-[48px] rounded-full bg-white/95 pl-11 pr-5 text-sm text-[#06076A] placeholder:text-[#64748B] focus:outline-none focus:ring-4 focus-visible:outline-none',
                    errors.email
                      ? 'border-status-critical focus:border-status-critical focus:ring-[#DC2626]/[0.12]'
                      : 'border-[#D5E1F8] focus:border-[#2563EB] focus:ring-[#2563EB]/[0.12]',
                  )}
                  error={errors.email?.message}
                  {...register('email')}
                />
              </motion.div>

              <motion.div {...makeStaggerItem(2)} className="flex flex-col gap-2">
                <FormField
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  label="Kata Sandi"
                  placeholder="Minimal 4 karakter"
                  autoComplete="current-password"
                  startAdornment={<Lock className="size-4 text-[#504B66]" aria-hidden="true" />}
                  inputClassName={cn(
                    'min-h-[48px] rounded-full bg-white/95 pl-11 pr-14 text-sm text-[#06076A] placeholder:text-[#64748B] focus:outline-none focus:ring-4 focus-visible:outline-none',
                    errors.password
                      ? 'border-status-critical focus:border-status-critical focus:ring-[#DC2626]/[0.12]'
                      : 'border-[#D5E1F8] focus:border-[#2563EB] focus:ring-[#2563EB]/[0.12]',
                  )}
                  error={errors.password?.message}
                  endAdornment={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="mr-0.5 flex size-11 items-center justify-center rounded-full text-[#504B66] transition-colors hover:bg-[#EEF4FF] hover:text-[#06076A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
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

                <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs">
                  <span className="text-[#504B66]">Sesi terenkripsi Sanctum</span>
                  <button
                    type="button"
                    onClick={handleOpenForgotModal}
                    className="rounded font-medium text-[#2563EB] transition-colors hover:text-[#002CF3] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
              </motion.div>

              <motion.div {...makeStaggerItem(3)}>
                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting}
                  className="mt-2 min-h-[48px] w-full rounded-full border-0 bg-gradient-to-r from-[#3B76F6] to-[#1D4ED8] font-semibold text-white shadow-[0_12px_28px_rgba(37,99,235,0.28)] transition-all duration-150 hover:from-[#2563EB] hover:to-[#002CF3] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    {submitting && (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                        className={cn('size-4 text-white', !shouldReduceMotion && 'animate-spin')}
                      >
                        <circle
                          cx="12"
                          cy="12"
                          r="9"
                          stroke="currentColor"
                          strokeOpacity="0.28"
                          strokeWidth="2.5"
                        />
                        <path
                          d="M21 12a9 9 0 0 0-9-9"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                    <span>{submitting ? 'Memverifikasi...' : 'Masuk'}</span>
                  </span>
                </Button>
              </motion.div>
            </form>

            {/* Closed Provisioning Notice */}
            <motion.div {...makeStaggerItem(4)} className="mt-7">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#DCE6FA]" aria-hidden="true" />
                <span className="text-[11px] font-medium text-[#64748B]">Akses Tertutup</span>
                <div className="h-px flex-1 bg-[#DCE6FA]" aria-hidden="true" />
              </div>
              <p className="mt-3 text-center text-xs leading-relaxed text-[#504B66]">
                Penambahan akun petugas hanya dikelola Admin Dinas Kesehatan. Gunakan fitur lupa kata sandi bila akses terkendala.
              </p>
            </motion.div>
          </section>
        </main>
      </div>

      <Modal
        open={forgotOpen}
        onOpenChange={(nextOpen) => {
          setForgotOpen(nextOpen)
          if (!nextOpen) {
            setForgotError(null)
          }
        }}
        title={forgotStep === 'request' ? 'Lupa Kata Sandi' : 'Atur Ulang Kata Sandi'}
        description={
          forgotStep === 'request'
            ? 'Masukkan email dinas Anda untuk menerima kode verifikasi 6 digit.'
            : `Masukkan kode verifikasi 6 digit dan kata sandi baru untuk ${forgotEmail}.`
        }
        maxWidthClass="max-w-md"
      >
        {forgotStep === 'request' ? (
          <form onSubmit={handleRequestResetCode} className="space-y-4">
            <FormField
              id="forgot-email"
              type="email"
              label="Email Dinas / Akun"
              placeholder="nama@palung.local"
              value={forgotEmail}
              onChange={(e) => {
                setForgotEmail(e.target.value)
                if (forgotError) setForgotError(null)
              }}
              autoComplete="email"
              startAdornment={<Mail className="size-4 text-[#6B7280]" aria-hidden="true" />}
              hint="Akun aktif akan menerima kode verifikasi 6 digit yang berlaku 15 menit."
            />

            {forgotError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/20 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
              >
                {forgotError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setForgotOpen(false)}
                disabled={forgotLoading}
                className="rounded-full"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={forgotLoading}
                className="rounded-full border-0 bg-[#2563EB] text-white hover:bg-[#002CF3]"
              >
                {forgotLoading ? 'Memproses...' : 'Kirim Kode Verifikasi'}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            {devResetCode ? (
              <div className="rounded-2xl border border-[#2563EB]/25 bg-[#EFF6FF] p-3.5 text-xs text-[#1E3A8A]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">Pratinjau Kode Verifikasi Lokal</p>
                    <p className="mt-0.5 text-[11px] text-[#3B82F6]">
                      Server menggunakan mailer log. Kode berlaku {expiresInMinutes} menit:
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotCode(devResetCode)
                      if (forgotError) setForgotError(null)
                    }}
                    className="rounded-full bg-[#2563EB] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#002CF3]"
                  >
                    Gunakan Kode
                  </button>
                </div>
                <p className="mt-2 font-mono text-lg font-bold tracking-[0.28em] text-[#06076A]">
                  {devResetCode}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#DCE6FA] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#475569]">
                Kode verifikasi 6 digit telah dikirim ke <span className="font-semibold text-[#0F172A]">{forgotEmail}</span> dan berlaku {expiresInMinutes} menit.
              </div>
            )}

            <FormField
              id="forgot-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              label="Kode Verifikasi (6 Digit)"
              placeholder="Contoh: 482910"
              value={forgotCode}
              onChange={(e) => {
                setForgotCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                if (forgotError) setForgotError(null)
              }}
              startAdornment={<KeyRound className="size-4 text-[#6B7280]" aria-hidden="true" />}
            />

            <FormField
              id="forgot-password"
              type={showForgotPassword ? 'text' : 'password'}
              label="Kata Sandi Baru"
              placeholder="Minimal 8 karakter"
              value={forgotPassword}
              onChange={(e) => {
                setForgotPassword(e.target.value)
                if (forgotError) setForgotError(null)
              }}
              autoComplete="new-password"
              startAdornment={<Lock className="size-4 text-[#6B7280]" aria-hidden="true" />}
              endAdornment={
                <button
                  type="button"
                  onClick={() => setShowForgotPassword((prev) => !prev)}
                  aria-label={showForgotPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                  className="mr-1.5 flex size-9 items-center justify-center rounded-full text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
                >
                  {showForgotPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              }
            />

            <FormField
              id="forgot-password-confirm"
              type={showForgotPassword ? 'text' : 'password'}
              label="Konfirmasi Kata Sandi Baru"
              placeholder="Ulangi kata sandi baru"
              value={forgotPasswordConfirm}
              onChange={(e) => {
                setForgotPasswordConfirm(e.target.value)
                if (forgotError) setForgotError(null)
              }}
              autoComplete="new-password"
              startAdornment={<ShieldCheck className="size-4 text-[#6B7280]" aria-hidden="true" />}
            />

            {forgotError && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/20 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
              >
                {forgotError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setForgotStep('request')
                    setForgotError(null)
                  }}
                  disabled={forgotLoading}
                  className="text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:underline"
                >
                  Ganti Email
                </button>
                <span className="text-xs text-slate-300">•</span>
                <button
                  type="button"
                  onClick={handleRequestResetCode}
                  disabled={forgotLoading}
                  className="text-xs font-medium text-[#2563EB] hover:text-[#002CF3] hover:underline"
                >
                  Kirim Ulang Kode
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setForgotOpen(false)}
                  disabled={forgotLoading}
                  className="rounded-full"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={forgotLoading}
                  className="rounded-full border-0 bg-[#2563EB] text-white hover:bg-[#002CF3]"
                >
                  {forgotLoading ? 'Menyimpan...' : 'Simpan Sandi Baru'}
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
