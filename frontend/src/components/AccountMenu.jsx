import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeftRight,
  Camera,
  Check,
  ChevronDown,
  Lock,
  LogOut,
  RotateCcw,
  Trash2,
  UserCog,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/Button'
import { FormField } from '@/components/ui/FormField'
import { Modal } from '@/components/ui/Modal'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { UserAvatar } from '@/components/ui/UserAvatar'
import { ROLE_LABELS } from '@/layouts/navigationConfig'
import { AVATAR_THEMES, QUICK_SWITCH_ROLES } from '@/lib/avatarThemes'
import { authService, resetSimulationDb, USE_MOCK } from '@/lib/serviceAdapter'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/useAuthStore'

const WORK_SHIFTS = [
  'Reguler Jam Kerja',
  'Shift Pagi (07.00-14.00)',
  'Shift Siang (14.00-21.00)',
  'Siaga On-Call 24 Jam',
]

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Nama lengkap minimal 3 karakter.')
    .max(80, 'Nama lengkap maksimal 80 karakter.'),
  title: z
    .string()
    .trim()
    .min(3, 'Jabatan atau gelar operasional minimal 3 karakter.')
    .max(80, 'Jabatan maksimal 80 karakter.'),
  email: z.string().trim().email('Masukkan format email yang valid.'),
  phone: z
    .string()
    .trim()
    .max(20, 'Nomor kontak maksimal 20 karakter.')
    .optional()
    .default(''),
  work_shift: z.string().trim().max(40).optional().default(''),
  avatar_initials: z
    .string()
    .trim()
    .max(2, 'Inisial monogram maksimal 2 huruf.')
    .optional()
    .default(''),
})

/**
 * Resize uploaded image onto a compact square JPEG data URL so it stays small in localStorage.
 */
function resizeAvatarToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const size = 224
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        const minSide = Math.min(img.width, img.height)
        const sx = (img.width - minSide) / 2
        const sy = (img.height - minSide) / 2
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.onerror = () => reject(new Error('Gagal memproses file gambar.'))
      img.src = String(reader.result)
    }
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'))
    reader.readAsDataURL(file)
  })
}

export function AccountMenu() {
  const user = useAuthStore((s) => s.user)
  const facility = useAuthStore((s) => s.facility)
  const setSession = useAuthStore((s) => s.setSession)
  const updateUser = useAuthStore((s) => s.updateUser)
  const clearSession = useAuthStore((s) => s.clearSession)

  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const shouldReduceMotion = useReducedMotion()

  const [menuOpen, setMenuOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || null)
  const [avatarTheme, setAvatarTheme] = useState(user?.avatar_theme || 'ink_lime')

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      title: user?.title || '',
      email: user?.email || '',
      phone: user?.phone || '',
      work_shift: user?.work_shift || WORK_SHIFTS[0],
      avatar_initials: user?.avatar_initials || '',
    },
  })

  const [watchedName, watchedTitle, watchedShift, watchedInitials] = useWatch({
    control,
    name: ['name', 'title', 'work_shift', 'avatar_initials'],
  })

  const saveProfileMutation = useMutation({
    mutationFn: (values) =>
      authService.updateProfile(user.id, {
        ...values,
        avatar_url: avatarUrl,
        avatar_theme: avatarTheme,
      }),
    onSuccess: (updated) => {
      updateUser(updated)
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] })
      toast.success('Profil & avatar akun berhasil diperbarui.')
      setEditOpen(false)
    },
    onError: (err) => {
      toast.error(err.message || 'Gagal memperbarui profil.')
    },
  })

  function openEditModal() {
    setMenuOpen(false)
    setAvatarUrl(user?.avatar_url || null)
    setAvatarTheme(user?.avatar_theme || 'ink_lime')
    reset({
      name: user?.name || '',
      title: user?.title || '',
      email: user?.email || '',
      phone: user?.phone || '',
      work_shift: user?.work_shift || WORK_SHIFTS[0],
      avatar_initials: user?.avatar_initials || '',
    })
    setEditOpen(true)
  }

  async function handleAvatarUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Format avatar harus JPG, PNG, atau WebP.')
      return
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error('Ukuran gambar avatar maksimal 3 MB.')
      return
    }
    try {
      const dataUrl = await resizeAvatarToDataUrl(file)
      setAvatarUrl(dataUrl)
      toast.success('Foto avatar siap disimpan.')
    } catch (err) {
      toast.error(err.message || 'Gagal memproses foto avatar.')
    }
  }

  async function handleQuickSwitch(roleId, homePath) {
    try {
      const session = await authService.loginDemo(roleId)
      setSession(session)
      setMenuOpen(false)
      toast.success(`Beralih ke ${session.user.name}`)
      navigate(homePath, { replace: true })
    } catch (err) {
      toast.error(err.message || 'Gagal mengganti role.')
    }
  }

  function handleResetSim() {
    resetSimulationDb()
    queryClient.invalidateQueries()
    setMenuOpen(false)
    toast.success('Data simulasi lokal dikembalikan ke kondisi awal.')
  }

  function handleLogout() {
    setMenuOpen(false)
    clearSession()
    navigate('/login', { replace: true })
  }

  const previewUser = {
    ...user,
    name: watchedName || user?.name,
    avatar_url: avatarUrl,
    avatar_theme: avatarTheme,
    avatar_initials: watchedInitials,
  }

  return (
    <>
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                key="account-menu-mobile-backdrop"
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={
                  shouldReduceMotion ? { duration: 0 } : { duration: 0.18, ease: 'easeOut' }
                }
                onClick={() => setMenuOpen(false)}
                className="fixed inset-0 z-30 bg-slate-950/20 backdrop-blur-[2px] md:hidden"
              />
            )}
          </AnimatePresence>,
          document.body,
        )}

      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Menu akun ${user?.name || 'pengguna'}`}
            aria-expanded={menuOpen}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-full border border-slate-200/90 bg-white p-1 transition-colors hover:bg-mist sm:justify-start sm:bg-mist sm:py-1 sm:pl-1.5 sm:pr-3"
          >
            <UserAvatar user={user} size="sm" />
            <div className="hidden min-w-0 max-w-[136px] text-left sm:block">
              <div className="truncate text-xs font-semibold text-ink">{user?.name}</div>
              <div className="truncate text-[11px] text-ink-muted">
                {facility?.code || ROLE_LABELS[user?.role]}
              </div>
            </div>
            <ChevronDown
              className="hidden size-3.5 shrink-0 text-ink-muted sm:block"
              aria-hidden="true"
            />
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          className="w-80 max-w-[calc(100vw-1.5rem)] rounded-3xl border-slate-200/90 p-4 shadow-float-lg"
        >
          <div className="flex flex-col gap-3">
            {/* Identity Summary */}
            <div className="flex items-start gap-3">
              <UserAvatar user={user} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-heading text-sm font-bold text-ink">
                  {user?.name}
                </div>
                <div className="truncate text-xs text-ink-muted">
                  {user?.title || ROLE_LABELS[user?.role]}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge variant="default" className="font-mono text-[10px]">
                    {facility?.code || ROLE_LABELS[user?.role]}
                  </Badge>
                  {user?.work_shift && (
                    <Badge variant="outline" className="text-[10px]">
                      {user.work_shift}
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <Button
              variant="outline"
              onClick={openEditModal}
              className="min-h-[44px] w-full justify-start rounded-2xl border-slate-200 bg-mist/60 px-3.5 text-xs font-semibold text-ink hover:bg-lime hover:border-lime-border"
            >
              <UserCog className="size-4 text-brand-700" aria-hidden="true" />
              <span>Edit Profil &amp; Avatar</span>
            </Button>

            {USE_MOCK && (
              <>
                <Separator className="bg-slate-100" />
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between px-1 font-mono text-[10px] font-bold tracking-wider text-ink-muted">
                    <span>QUICK SWITCHER ROLE</span>
                    <ArrowLeftRight className="size-3 text-ink-muted" aria-hidden="true" />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {QUICK_SWITCH_ROLES.map((item) => {
                      const isCurrent = user?.id === item.id
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleQuickSwitch(item.id, item.home)}
                          className={cn(
                            'min-h-[44px] truncate rounded-xl px-2.5 py-1 text-left text-[11px] font-semibold transition-colors',
                            isCurrent
                              ? 'bg-ink text-white shadow-sm'
                              : 'border border-slate-200 bg-white text-ink hover:bg-mist',
                          )}
                        >
                          {item.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <Button
                  variant="outline"
                  onClick={handleResetSim}
                  className="min-h-[44px] w-full justify-start rounded-2xl border-slate-200 bg-white px-3.5 text-xs font-semibold text-ink hover:bg-mist"
                >
                  <RotateCcw className="size-4 text-ink-muted" aria-hidden="true" />
                  <span>Reset Data Simulasi</span>
                </Button>
              </>
            )}

            <Separator className="bg-slate-100" />

            <Button
              variant="outline"
              onClick={handleLogout}
              className="min-h-[44px] w-full justify-start rounded-2xl border-slate-200 bg-white px-3.5 text-xs font-semibold text-ink hover:border-red-200 hover:bg-red-50 hover:text-status-critical"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span>Keluar dari Sesi</span>
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      {/* Edit Profile & Avatar Modal */}
      <Modal
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Pengaturan Profil & Avatar"
        description="Sesuaikan identitas tampilan, foto atau warna avatar, kontak, serta jadwal tugas Anda."
        maxWidthClass="max-w-xl"
      >
        <form
          onSubmit={handleSubmit((values) => saveProfileMutation.mutate(values))}
          noValidate
          className="flex flex-col gap-5"
        >
          {/* Live Preview Banner */}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200/80 bg-mist p-4">
            <UserAvatar user={previewUser} size="xl" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-heading text-base font-bold text-ink">
                {watchedName || 'Nama Pengguna'}
              </div>
              <div className="truncate text-xs text-ink-muted">
                {watchedTitle || ROLE_LABELS[user?.role]}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge variant="default" className="font-mono text-[10px]">
                  {facility?.name || 'Lintas Puskesmas (Kurir)'}
                </Badge>
                {watchedShift && (
                  <Badge variant="outline" className="text-[10px]">
                    {watchedShift}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Avatar Customization */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Kustomisasi Avatar
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800">
                <Camera className="size-4 text-lime" aria-hidden="true" />
                <span>Unggah Foto Profil</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarUpload}
                  className="sr-only"
                />
              </label>

              {avatarUrl && (
                <Button
                  variant="dangerOutline"
                  size="sm"
                  onClick={() => setAvatarUrl(null)}
                  className="min-h-[44px] rounded-full px-3.5 text-xs"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  <span>Gunakan Monogram</span>
                </Button>
              )}
            </div>

            <div className="grid gap-3 pt-1 sm:grid-cols-12 sm:items-end">
              <div className="flex flex-col gap-1.5 sm:col-span-8">
                <span className="text-xs font-medium text-ink">
                  Tema Warna Monogram Avatar
                </span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_THEMES.map((theme) => {
                    const selected = avatarTheme === theme.id
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        aria-label={`Tema avatar ${theme.label}`}
                        aria-pressed={selected}
                        onClick={() => {
                          setAvatarTheme(theme.id)
                          if (avatarUrl) setAvatarUrl(null)
                        }}
                        className={cn(
                          'flex size-11 items-center justify-center rounded-full border-2 transition-transform',
                          theme.swatchClass,
                          selected ? 'scale-105 ring-2 ring-ink ring-offset-2' : 'opacity-85 hover:opacity-100',
                        )}
                      >
                        {selected && (
                          <Check
                            className={cn(
                              'size-4',
                              theme.id === 'lime_ink' ? 'text-ink' : 'text-white',
                            )}
                            strokeWidth={3}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="sm:col-span-4">
                <FormField
                  id="profile-initials"
                  label="Inisial (Opsional)"
                  placeholder="Otomatis"
                  maxLength={2}
                  inputClassName="font-mono uppercase text-center"
                  error={errors.avatar_initials?.message}
                  {...register('avatar_initials')}
                />
              </div>
            </div>
          </div>

          {/* Editable User Fields */}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="profile-name"
              label="Nama Lengkap"
              placeholder="Contoh: Apt. Rina Marlina, S.Farm"
              error={errors.name?.message}
              {...register('name')}
            />
            <FormField
              id="profile-title"
              label="Jabatan / Gelar Tugas"
              placeholder="Contoh: Apoteker Penanggung Jawab"
              error={errors.title?.message}
              {...register('title')}
            />
            <FormField
              id="profile-email"
              type="email"
              label="Email Operasional"
              placeholder="nama@palung.local"
              error={errors.email?.message}
              {...register('email')}
            />
            <FormField
              id="profile-phone"
              type="tel"
              label="No. HP Koordinasi"
              placeholder="Contoh: 0812-3456-7890"
              error={errors.phone?.message}
              {...register('phone')}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-shift" className="block text-sm font-medium text-ink">
              Jadwal Shift Operasional
            </label>
            <select
              id="profile-shift"
              {...register('work_shift')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-ink focus:border-ink"
            >
              {WORK_SHIFTS.map((shift) => (
                <option key={shift} value={shift}>
                  {shift}
                </option>
              ))}
            </select>
          </div>

          {/* Governance Read-Only Security Guardrails */}
          <div className="rounded-2xl border border-slate-200/80 bg-mist p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-ink">
              <Lock className="size-3.5 text-brand-700" aria-hidden="true" />
              <span>Atribut Tata Kelola Terkunci (Otorisasi Dinkes)</span>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-white px-3 py-2">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                  Peran Sistem
                </div>
                <div className="mt-0.5 font-semibold text-ink">
                  {ROLE_LABELS[user?.role]}
                </div>
              </div>
              <div className="rounded-xl bg-white px-3 py-2">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                  Unit / Faskes Induk
                </div>
                <div className="mt-0.5 font-semibold text-ink">
                  {facility ? `${facility.name} (${facility.code})` : 'Lintas Puskesmas'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              variant="outline"
              onClick={() => setEditOpen(false)}
              className="min-h-[44px] rounded-full border-slate-300 px-4 text-ink hover:bg-mist"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="ink"
              disabled={saveProfileMutation.isPending}
              className="min-h-[44px] rounded-full px-5 font-semibold"
            >
              {saveProfileMutation.isPending ? 'Menyimpan...' : 'Simpan Profil'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
