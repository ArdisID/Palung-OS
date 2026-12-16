import { zodResolver } from '@hookform/resolvers/zod'
import * as Tabs from '@radix-ui/react-tabs'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/card'
import { FormField } from '@/components/ui/FormField'
import { Modal } from '@/components/ui/Modal'
import { PillSelect } from '@/components/ui/PillSelect'
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/StateView'
import { ColdChainBadge, NppBlockedBadge } from '@/components/ui/StatusBadge'
import { masterDataService, USE_MOCK, userManagementService } from '@/lib/serviceAdapter'
import { cn, formatDateTimeID } from '@/lib/utils'
import { useAuthStore } from '@/stores/useAuthStore'

const SM_QUERY = '(min-width: 640px)'
const LG_QUERY = '(min-width: 1024px)'

function subscribeMedia(query, callback) {
  const mql = window.matchMedia(query)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

function subscribeSm(callback) {
  return subscribeMedia(SM_QUERY, callback)
}

function subscribeLg(callback) {
  return subscribeMedia(LG_QUERY, callback)
}

function getSmSnapshot() {
  return window.matchMedia(SM_QUERY).matches
}

function getLgSnapshot() {
  return window.matchMedia(LG_QUERY).matches
}

const REGULATORY_CLASS_LABELS = {
  keras: 'Obat Keras',
  bebas: 'Obat Bebas',
  bebas_terbatas: 'Obat Bebas Terbatas',
  narkotika_psikotropika: 'Narkotika / Psikotropika',
}

function formatRegulatoryClass(value) {
  if (!value) return 'Belum Terklasifikasi'
  if (REGULATORY_CLASS_LABELS[value]) return REGULATORY_CLASS_LABELS[value]
  return value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function generateTempPassword() {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  const length = 10
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint32Array(length)
    window.crypto.getRandomValues(bytes)
    return Array.from(bytes, (b) => charset[b % charset.length]).join('')
  }
  let fallback = 'Plg'
  for (let i = 0; i < 7; i += 1) {
    fallback += charset.charAt((i * 11 + 7) % charset.length)
  }
  return fallback
}

const staffProvisionSchema = z
  .object({
    name: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter.'),
    email: z.string().trim().email('Masukkan alamat email dinas yang valid.'),
    nip_sipa: z.string().trim().min(5, 'NIP / Nomor SIPA minimal 5 karakter.'),
    role: z.enum(['apoteker', 'kurir'], {
      message: 'Pilih role operasional petugas.',
    }),
    facility_id: z.string().optional().default(''),
    temp_password: z
      .string()
      .min(8, 'Kata sandi sementara minimal 8 karakter.'),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'apoteker' && !data.facility_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['facility_id'],
        message: 'Pilih Puskesmas penempatan untuk Apoteker.',
      })
    }
  })

export function MasterDataPage() {
  const user = useAuthStore((s) => s.user)
  const queryClient = useQueryClient()
  const isSmOrUp = useSyncExternalStore(subscribeSm, getSmSnapshot, () => true)
  const isLgOrUp = useSyncExternalStore(subscribeLg, getLgSnapshot, () => true)

  const [staffSearch, setStaffSearch] = useState('')
  const [staffRoleFilter, setStaffRoleFilter] = useState('all')
  const [provisionOpen, setProvisionOpen] = useState(false)
  const [pendingUserId, setPendingUserId] = useState(null)

  const query = useQuery({
    queryKey: ['master-data'],
    queryFn: () => masterDataService.getOverview(),
  })

  const usersQuery = useQuery({
    queryKey: ['dinkes-users'],
    queryFn: () => userManagementService.getUsers(),
  })

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(staffProvisionSchema),
    defaultValues: {
      name: '',
      email: '',
      nip_sipa: '',
      role: 'apoteker',
      facility_id: '',
      temp_password: '',
    },
  })

  const watchedRole = useWatch({ control, name: 'role' })

  const createUserMutation = useMutation({
    mutationFn: (payload) => userManagementService.createUser({ ...payload, actor: user }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['dinkes-users'] })
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] })
      toast.success(`Akun petugas ${created.name} berhasil didaftarkan & dicatat di Audit Trail.`)
      setProvisionOpen(false)
      reset({
        name: '',
        email: '',
        nip_sipa: '',
        role: 'apoteker',
        facility_id: '',
        temp_password: '',
      })
    },
    onError: (err) => {
      const msg = err.message || 'Gagal mendaftarkan akun petugas.'
      if (msg.toLowerCase().includes('email')) {
        setError('email', { type: 'manual', message: msg })
      }
      toast.error(msg)
    },
  })

  const toggleStatusMutation = useMutation({
    mutationFn: ({ userId, isActive }) =>
      userManagementService.toggleUserStatus({ userId, isActive, actor: user }),
    onMutate: ({ userId }) => {
      setPendingUserId(userId)
    },
    onSettled: () => {
      setPendingUserId(null)
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['dinkes-users'] })
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] })
      toast.success(
        updated.is_active
          ? `Akun ${updated.name} diaktifkan kembali.`
          : `Akun ${updated.name} dinonaktifkan (riwayat transaksi tetap terjaga).`,
      )
    },
    onError: (err) => {
      toast.error(err.message || 'Gagal memperbarui status akun.')
    },
  })

  const staffUsers = useMemo(() => usersQuery.data ?? [], [usersQuery.data])

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase()
    return staffUsers.filter((item) => {
      const matchRole = staffRoleFilter === 'all' || item.role === staffRoleFilter
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        (item.nip_sipa || '').toLowerCase().includes(q) ||
        (item.facility?.name || 'lintas unit').toLowerCase().includes(q) ||
        (item.facility?.code || '').toLowerCase().includes(q)
      return matchRole && matchQuery
    })
  }, [staffUsers, staffSearch, staffRoleFilter])

  if (query.isLoading) {
    return <TableSkeleton label="Memuat master data obat dan fasilitas..." />
  }

  if (query.isError) {
    return <ErrorState title="Gagal memuat master data" onRetry={() => query.refetch()} />
  }

  const { facilities, medicines } = query.data
  const puskesmasFacilities = facilities.filter((f) => f.type === 'puskesmas')
  const coldChainCount = medicines.filter((m) => m.storage_condition === 'cold_chain_2_8c').length
  const activeStaffCount = staffUsers.filter((u) => u.is_active !== false).length

  function handleOpenProvisionModal() {
    reset({
      name: '',
      email: '',
      nip_sipa: '',
      role: 'apoteker',
      facility_id: puskesmasFacilities[0]?.id ? String(puskesmasFacilities[0].id) : '',
      temp_password: '',
    })
    clearErrors()
    setProvisionOpen(true)
  }

  function handleRoleChange(nextRole) {
    setValue('role', nextRole, { shouldValidate: true })
    if (nextRole === 'kurir') {
      setValue('facility_id', '', { shouldValidate: true })
      clearErrors('facility_id')
    } else if (puskesmasFacilities[0]?.id) {
      setValue('facility_id', String(puskesmasFacilities[0].id), { shouldValidate: false })
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.015em] text-[#06076A] sm:text-[28px]">
            Master Obat &amp; Jaringan Puskesmas
          </h1>
          <p className="mt-1 text-sm text-[#504B66]">
            Golongan regulasi obat, titik geolokasi faskes, dan akun petugas operasional
          </p>
        </div>
        <span className="font-mono text-xs text-[#64748B]">
          {USE_MOCK ? '[DATA SIMULASI] · Regulasi & Provisioning' : 'Regulasi & Provisioning'}
        </span>
      </div>

      {/* Compact Summary Strip (4 Kolom) */}
      <section aria-label="Ringkasan master data">
        <h2 className="sr-only">Ringkasan Master Data</h2>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#DCE6FA] bg-[#DCE6FA] shadow-card lg:grid-cols-4">
          <div className="bg-[#FDFEFE] p-5">
            <div className="text-xs font-medium text-[#64748B]">Puskesmas Terdaftar</div>
            <div className="mt-1.5 font-heading text-[28px] font-medium leading-none tabular-nums text-[#06076A]">
              {puskesmasFacilities.length}
            </div>
            <div className="mt-1.5 text-xs text-[#64748B]">Fasilitas tingkat pertama aktif</div>
          </div>

          <div className="bg-[#FDFEFE] p-5">
            <div className="text-xs font-medium text-[#64748B]">Master Obat</div>
            <div className="mt-1.5 font-heading text-[28px] font-medium leading-none tabular-nums text-[#06076A]">
              {medicines.length}
            </div>
            <div className="mt-1.5 text-xs text-[#64748B]">Terklasifikasi golongan regulasi</div>
          </div>

          <div className="bg-[#FDFEFE] p-5">
            <div className="text-xs font-medium text-[#64748B]">Item Cold Chain</div>
            <div className="mt-1.5 font-heading text-[28px] font-medium leading-none tabular-nums text-[#06076A]">
              {coldChainCount}
            </div>
            <div className="mt-1.5 text-xs text-[#64748B]">Wajib suhu 2-8C selama transit</div>
          </div>

          <div className="bg-[#FDFEFE] p-5">
            <div className="text-xs font-medium text-[#64748B]">Petugas Aktif</div>
            <div className="mt-1.5 font-heading text-[28px] font-medium leading-none tabular-nums text-[#002CF3]">
              {activeStaffCount}
            </div>
            <div className="mt-1.5 text-xs text-[#64748B]">
              Dari {staffUsers.length} akun operasional
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Tabel master obat, fasilitas kesehatan, dan akun petugas">
        <h2 className="sr-only">Daftar Master Obat, Fasilitas, dan Akun Petugas</h2>
        <Tabs.Root defaultValue="medicines" className="flex flex-col gap-4">
          <Tabs.List
            aria-label="Kategori master data"
            className="inline-flex max-w-full flex-wrap gap-1 self-start rounded-xl border border-[#DCE6FA] bg-[#FDFEFE] p-1"
          >
            <Tabs.Trigger
              value="medicines"
              className="min-h-[44px] rounded-lg border border-transparent px-4 py-1.5 text-xs font-medium text-[#504B66] transition-colors hover:text-[#06076A] data-[state=active]:border-[#BFDBFE] data-[state=active]:bg-[#EFF4FF] data-[state=active]:font-semibold data-[state=active]:text-[#002CF3] sm:text-sm"
            >
              Master Obat ({medicines.length})
            </Tabs.Trigger>
            <Tabs.Trigger
              value="facilities"
              className="min-h-[44px] rounded-lg border border-transparent px-4 py-1.5 text-xs font-medium text-[#504B66] transition-colors hover:text-[#06076A] data-[state=active]:border-[#BFDBFE] data-[state=active]:bg-[#EFF4FF] data-[state=active]:font-semibold data-[state=active]:text-[#002CF3] sm:text-sm"
            >
              Fasilitas Kesehatan ({facilities.length})
            </Tabs.Trigger>
            <Tabs.Trigger
              value="staff"
              className="min-h-[44px] rounded-lg border border-transparent px-4 py-1.5 text-xs font-medium text-[#504B66] transition-colors hover:text-[#06076A] data-[state=active]:border-[#BFDBFE] data-[state=active]:bg-[#EFF4FF] data-[state=active]:font-semibold data-[state=active]:text-[#002CF3] sm:text-sm"
            >
              Manajemen Akun Petugas ({staffUsers.length})
            </Tabs.Trigger>
          </Tabs.List>

          {/* Tab 1: Master Obat */}
          <Tabs.Content value="medicines" className="data-[state=active]:animate-tab-enter focus:outline-none">
            <Card className="overflow-hidden rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-card">
              <CardContent className="p-0">
                {!isSmOrUp ? (
                  <div className="flex flex-col gap-3 p-4">
                    {medicines.map((med) => (
                      <article
                        key={med.id}
                        className="flex flex-col gap-2.5 rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#002CF3]">
                            {med.sku_code}
                          </span>
                          <span className="text-xs font-medium text-[#504B66]">
                            {formatRegulatoryClass(med.regulatory_class)}
                          </span>
                        </div>
                        <div>
                          <h3 className="font-heading text-sm font-semibold text-[#06076A]">
                            {med.generic_name} {med.strength}
                          </h3>
                          <p className="text-xs text-[#64748B]">
                            Bentuk {med.dosage_form} &middot; Satuan {med.unit}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {med.storage_condition === 'cold_chain_2_8c' ? (
                            <ColdChainBadge />
                          ) : (
                            <span className="rounded-md border border-[#DCE6FA] bg-[#FDFEFE] px-2.5 py-0.5 text-xs font-medium text-[#06076A]">
                              Suhu Ruang
                            </span>
                          )}
                          {!med.is_redistributable && <NppBlockedBadge />}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                      <caption className="sr-only">
                        Daftar master obat beserta golongan regulasi dan syarat penyimpanan SOP
                      </caption>
                      <thead>
                        <tr className="border-b border-[#DCE6FA] bg-[#F6F8FC]">
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            SKU
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Nama generik &amp; sediaan
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Golongan regulasi
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Syarat penyimpanan &amp; SOP
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8EEF9]">
                        {medicines.map((med) => (
                          <tr
                            key={med.id}
                            className="border-l-2 border-l-transparent transition-colors hover:border-l-[#002CF3] hover:bg-[#F6F8FC]"
                          >
                            <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#002CF3]">
                              {med.sku_code}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-[#06076A]">
                                {med.generic_name} {med.strength}
                              </div>
                              <div className="text-xs text-[#64748B]">
                                Bentuk {med.dosage_form} &middot; Satuan {med.unit}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-xs font-medium text-[#06076A]">
                              {formatRegulatoryClass(med.regulatory_class)}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap gap-1.5">
                                {med.storage_condition === 'cold_chain_2_8c' ? (
                                  <ColdChainBadge />
                                ) : (
                                  <span className="rounded-md border border-[#DCE6FA] bg-[#F6F8FC] px-2.5 py-0.5 text-xs font-medium text-[#06076A]">
                                    Suhu Ruang
                                  </span>
                                )}
                                {!med.is_redistributable && <NppBlockedBadge />}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </Tabs.Content>

          {/* Tab 2: Fasilitas Kesehatan */}
          <Tabs.Content value="facilities" className="data-[state=active]:animate-tab-enter focus:outline-none">
            <Card className="overflow-hidden rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-card">
              <CardContent className="p-0">
                {!isSmOrUp ? (
                  <div className="flex flex-col gap-3 p-4">
                    {facilities.map((fac) => (
                      <article
                        key={fac.id}
                        className="flex flex-col gap-2.5 rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#002CF3]">
                            {fac.code}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                            {fac.latitude.toFixed(4)}, {fac.longitude.toFixed(4)}
                          </span>
                        </div>
                        <div>
                          <h3 className="font-heading text-sm font-semibold text-[#06076A]">
                            {fac.name}
                          </h3>
                          <p className="text-xs text-[#64748B]">{fac.phone}</p>
                        </div>
                        <div className="border-t border-[#DCE6FA]/80 pt-2.5 text-xs text-[#504B66]">
                          <span className="font-medium text-[#06076A]">{fac.district}</span> &middot;{' '}
                          {fac.address}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                      <caption className="sr-only">
                        Daftar fasilitas kesehatan jaringan PALUNG-OS beserta alamat dan koordinat
                        geografis
                      </caption>
                      <thead>
                        <tr className="border-b border-[#DCE6FA] bg-[#F6F8FC]">
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Kode unit
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Nama fasilitas
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Kecamatan &amp; alamat
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Koordinat
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8EEF9]">
                        {facilities.map((fac) => (
                          <tr
                            key={fac.id}
                            className="border-l-2 border-l-transparent transition-colors hover:border-l-[#002CF3] hover:bg-[#F6F8FC]"
                          >
                            <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#002CF3]">
                              {fac.code}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-[#06076A]">{fac.name}</div>
                              <div className="text-xs text-[#64748B]">{fac.phone}</div>
                            </td>
                            <td className="px-4 py-3.5 text-[#504B66]">
                              <div className="font-medium text-[#06076A]">{fac.district}</div>
                              <div className="text-xs text-[#64748B]">{fac.address}</div>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#64748B]">
                              {fac.latitude.toFixed(4)}, {fac.longitude.toFixed(4)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </Tabs.Content>

          {/* Tab 3: Manajemen Akun Petugas (Closed Provisioning) */}
          <Tabs.Content value="staff" className="data-[state=active]:animate-tab-enter focus:outline-none">
            <Card className="overflow-hidden rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-card">
              <div className="flex flex-col gap-3 border-b border-[#DCE6FA]/80 p-5 xl:flex-row xl:items-center xl:justify-between">
                <div className="min-w-0 xl:max-w-lg">
                  <h3 className="font-heading text-base font-semibold text-[#06076A]">
                    Daftar Akun Petugas Operasional
                  </h3>
                  <p className="mt-0.5 text-xs text-[#504B66]">
                    Registrasi akun tertutup oleh Admin Dinkes tanpa menghapus rekam jejak transaksi
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 xl:shrink-0">
                  <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-initial">
                    <Search
                      aria-hidden="true"
                      strokeWidth={1.5}
                      className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#64748B]"
                    />
                    <input
                      id="staff-search"
                      type="search"
                      aria-label="Cari nama, email dinas, atau NIP SIPA petugas"
                      value={staffSearch}
                      onChange={(e) => setStaffSearch(e.target.value)}
                      placeholder="Cari nama atau NIP/SIPA"
                      className="min-h-[44px] w-full rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] pl-9 pr-4 text-xs text-[#06076A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                    />
                  </div>

                  <PillSelect
                    id="staff-role-filter"
                    aria-label="Filter role akun petugas"
                    value={staffRoleFilter}
                    onChange={(e) => setStaffRoleFilter(e.target.value)}
                    className="rounded-xl border-[#DCE6FA] bg-[#F6F8FC] text-[#06076A] focus:border-[#2563EB]"
                  >
                    <option value="all">Semua Role</option>
                    <option value="apoteker">Apoteker</option>
                    <option value="kurir">Kurir</option>
                  </PillSelect>

                  <Button
                    type="button"
                    onClick={handleOpenProvisionModal}
                    className="min-h-[44px] rounded-xl border border-[#002CF3] bg-[#002CF3] px-4 text-xs font-semibold text-white hover:bg-[#06076A]"
                  >
                    + Daftarkan Petugas
                  </Button>
                </div>
              </div>

              <CardContent className="p-0">
                {usersQuery.isLoading ? (
                  <div className="p-5 text-xs text-[#64748B]">Memuat daftar akun petugas...</div>
                ) : usersQuery.isError ? (
                  <div className="p-5">
                    <ErrorState
                      title="Gagal memuat daftar akun petugas"
                      onRetry={() => usersQuery.refetch()}
                    />
                  </div>
                ) : filteredStaff.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      title="Tidak ada akun petugas yang cocok"
                      description="Sesuaikan kata kunci pencarian atau daftarkan petugas baru."
                      actionLabel="Reset Filter"
                      onAction={() => {
                        setStaffSearch('')
                        setStaffRoleFilter('all')
                      }}
                    />
                  </div>
                ) : !isLgOrUp ? (
                  <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
                    {filteredStaff.map((staff) => {
                      const isActive = staff.is_active !== false
                      const isBusy =
                        toggleStatusMutation.isPending && pendingUserId === staff.id
                      return (
                        <article
                          key={staff.id}
                          className="flex flex-col gap-3 rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="truncate font-heading text-sm font-semibold text-[#06076A]">
                                {staff.name}
                              </h4>
                              <p className="truncate font-mono text-xs text-[#64748B]">
                                {staff.email}
                              </p>
                            </div>
                            <span
                              className={cn(
                                'shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                                isActive
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-red-200 bg-red-50 text-status-critical',
                              )}
                            >
                              {isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={cn(
                                'rounded-md border px-2 py-0.5 font-medium',
                                staff.role === 'apoteker'
                                  ? 'border-[#BFDBFE] bg-[#EFF4FF] text-[#06076A]'
                                  : 'border-[#DCE6FA] bg-[#FDFEFE] text-[#504B66]',
                              )}
                            >
                              {staff.role === 'apoteker' ? 'Apoteker' : 'Kurir'}
                            </span>
                            <span className="font-mono text-[#64748B]">
                              {staff.nip_sipa || '-'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE6FA]/80 pt-3">
                            <div className="text-xs text-[#504B66]">
                              <span className="font-medium text-[#06076A]">
                                {staff.role === 'kurir'
                                  ? 'Lintas Unit'
                                  : staff.facility?.code || '-'}
                              </span>
                              {staff.role === 'apoteker' && staff.facility?.name && (
                                <span> &middot; {staff.facility.name}</span>
                              )}
                            </div>

                            <Button
                              type="button"
                              variant={isActive ? 'dangerOutline' : 'outline'}
                              disabled={isBusy}
                              onClick={() =>
                                toggleStatusMutation.mutate({
                                  userId: staff.id,
                                  isActive: !isActive,
                                })
                              }
                              className={cn(
                                'min-h-[44px] rounded-xl px-4 text-xs font-semibold',
                                !isActive &&
                                  'border-[#BFDBFE] bg-[#EFF4FF] text-[#002CF3] hover:bg-[#DBEAFE]/70',
                              )}
                            >
                              {isBusy
                                ? 'Memproses...'
                                : isActive
                                  ? 'Nonaktifkan'
                                  : 'Aktifkan'}
                            </Button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <caption className="sr-only">
                        Daftar akun operasional Apoteker dan Kurir yang dikelola Admin Dinkes
                      </caption>
                      <thead>
                        <tr className="border-b border-[#DCE6FA] bg-[#F6F8FC]">
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Nama &amp; email dinas
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Role
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            NIP / SIPA
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Penempatan fasilitas
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-medium text-[#64748B]"
                          >
                            Status
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 text-right font-heading text-xs font-medium text-[#64748B]"
                          >
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8EEF9]">
                        {filteredStaff.map((staff) => {
                          const isActive = staff.is_active !== false
                          const isBusy =
                            toggleStatusMutation.isPending && pendingUserId === staff.id
                          return (
                            <tr
                              key={staff.id}
                              className="border-l-2 border-l-transparent transition-colors hover:border-l-[#002CF3] hover:bg-[#F6F8FC]"
                            >
                              <td className="px-4 py-3.5 align-middle">
                                <div className="font-semibold text-[#06076A]">{staff.name}</div>
                                <div className="font-mono text-xs text-[#64748B]">
                                  {staff.email}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                <span
                                  className={cn(
                                    'inline-flex rounded-md border px-2 py-0.5 text-xs font-medium',
                                    staff.role === 'apoteker'
                                      ? 'border-[#BFDBFE] bg-[#EFF4FF] text-[#06076A]'
                                      : 'border-[#DCE6FA] bg-[#F6F8FC] text-[#504B66]',
                                  )}
                                >
                                  {staff.role === 'apoteker' ? 'Apoteker' : 'Kurir'}
                                </span>
                              </td>
                              <td className="px-4 py-3.5 align-middle font-mono text-xs font-medium text-[#06076A]">
                                {staff.nip_sipa || '-'}
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                {staff.role === 'kurir' ? (
                                  <span className="font-mono text-xs font-medium text-[#64748B]">
                                    Lintas Unit
                                  </span>
                                ) : (
                                  <div>
                                    <div className="font-mono text-xs font-semibold text-[#002CF3]">
                                      {staff.facility?.code || '-'}
                                    </div>
                                    <div className="text-xs text-[#64748B]">
                                      {staff.facility?.name || 'Belum ditetapkan'}
                                    </div>
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                <span
                                  className={cn(
                                    'inline-flex rounded-md border px-2 py-0.5 text-xs font-medium',
                                    isActive
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                      : 'border-red-200 bg-red-50 text-status-critical',
                                  )}
                                >
                                  {isActive ? 'Aktif' : 'Nonaktif'}
                                </span>
                                {!isActive && staff.deactivated_at && (
                                  <div className="mt-1 font-mono text-[11px] text-[#64748B]">
                                    {formatDateTimeID(staff.deactivated_at)}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3.5 text-right align-middle">
                                <Button
                                  type="button"
                                  variant={isActive ? 'dangerOutline' : 'outline'}
                                  disabled={isBusy}
                                  onClick={() =>
                                    toggleStatusMutation.mutate({
                                      userId: staff.id,
                                      isActive: !isActive,
                                    })
                                  }
                                  className={cn(
                                    'min-h-[44px] rounded-xl px-4 text-xs font-semibold',
                                    !isActive &&
                                      'border-[#BFDBFE] bg-[#EFF4FF] text-[#002CF3] hover:bg-[#DBEAFE]/70',
                                  )}
                                >
                                  {isBusy
                                    ? 'Memproses...'
                                    : isActive
                                      ? 'Nonaktifkan'
                                      : 'Aktifkan'}
                                </Button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </Tabs.Content>
        </Tabs.Root>
      </section>

      {/* Modal: + Daftarkan Petugas */}
      <Modal
        open={provisionOpen}
        onOpenChange={setProvisionOpen}
        title="Daftarkan Akun Petugas Baru"
        description="Registrasi resmi akun Apoteker Puskesmas atau Kurir Logistik oleh Admin Dinkes"
      >
        <form
          onSubmit={handleSubmit((values) => createUserMutation.mutate(values))}
          noValidate
          className="flex flex-col gap-4"
        >
          <FormField
            id="staff-name"
            label="Nama Lengkap"
            placeholder="Apt. Sari Wulandari, S.Farm"
            error={errors.name?.message}
            {...register('name')}
          />

          <FormField
            id="staff-email"
            type="email"
            label="Email Dinas"
            placeholder="apoteker.gayamsari@palung.local"
            error={errors.email?.message}
            {...register('email')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="staff-nip-sipa"
              label="NIP / Nomor SIPA"
              placeholder="SIPA-3374/2026/0991"
              inputClassName="font-mono"
              error={errors.nip_sipa?.message}
              {...register('nip_sipa')}
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="staff-role" className="block text-sm font-medium text-[#06076A]">
                Role Petugas
              </label>
              <select
                id="staff-role"
                {...register('role', {
                  onChange: (e) => handleRoleChange(e.target.value),
                })}
                className="min-h-[44px] w-full rounded-xl border border-[#DCE6FA] bg-[#FDFEFE] px-3 text-sm text-[#06076A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              >
                <option value="apoteker">Apoteker Puskesmas</option>
                <option value="kurir">Kurir Logistik (Lintas Unit)</option>
              </select>
              {errors.role?.message && (
                <p role="alert" className="text-xs font-medium text-status-critical">
                  {errors.role.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="staff-facility" className="block text-sm font-medium text-[#06076A]">
              Penempatan Puskesmas
            </label>
            <select
              id="staff-facility"
              disabled={watchedRole === 'kurir'}
              aria-invalid={errors.facility_id ? 'true' : undefined}
              {...register('facility_id')}
              className={cn(
                'min-h-[44px] w-full rounded-xl border px-3 text-sm transition-colors focus:outline-none',
                watchedRole === 'kurir'
                  ? 'cursor-not-allowed border-[#DCE6FA] bg-[#F6F8FC] text-[#64748B]'
                  : 'border-[#DCE6FA] bg-[#FDFEFE] text-[#06076A] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15',
              )}
            >
              {watchedRole === 'kurir' ? (
                <option value="">Lintas Unit (Tidak terikat 1 Puskesmas)</option>
              ) : (
                <>
                  <option value="">Pilih Puskesmas penempatan</option>
                  {puskesmasFacilities.map((fac) => (
                    <option key={fac.id} value={String(fac.id)}>
                      {fac.code} &middot; {fac.name}
                    </option>
                  ))}
                </>
              )}
            </select>
            {watchedRole === 'kurir' && (
              <p className="text-xs text-[#64748B]">
                Penempatan fasilitas otomatis dinonaktifkan karena Kurir bertugas lintas unit.
              </p>
            )}
            {errors.facility_id?.message && (
              <p role="alert" className="text-xs font-medium text-status-critical">
                {errors.facility_id.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="staff-password" className="block text-sm font-medium text-[#06076A]">
                Kata Sandi Sementara
              </label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const generated = generateTempPassword()
                  setValue('temp_password', generated, { shouldValidate: true })
                }}
                className="min-h-[44px] rounded-xl border-[#BFDBFE] bg-[#EFF4FF] px-3.5 text-xs font-semibold text-[#002CF3] hover:bg-[#DBEAFE]/70"
              >
                Generate Sandi
              </Button>
            </div>
            <input
              id="staff-password"
              type="text"
              placeholder="Minimal 8 karakter atau klik Generate Sandi"
              aria-invalid={errors.temp_password ? 'true' : undefined}
              {...register('temp_password')}
              className={cn(
                'min-h-[44px] w-full rounded-xl border bg-[#FDFEFE] px-3.5 py-2 font-mono text-sm text-[#06076A] placeholder:font-sans placeholder:text-[#64748B] focus:outline-none focus:ring-2',
                errors.temp_password
                  ? 'border-status-critical focus:border-status-critical focus:ring-red-600/15'
                  : 'border-[#DCE6FA] focus:border-[#2563EB] focus:ring-[#2563EB]/15',
              )}
            />
            {errors.temp_password?.message && (
              <p role="alert" className="text-xs font-medium text-status-critical">
                {errors.temp_password.message}
              </p>
            )}
            <p className="rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] px-3.5 py-2.5 text-xs text-[#504B66]">
              Catatan keamanan: Petugas wajib mengganti kata sandi sementara ini saat login pertama.
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[#DCE6FA]/70 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setProvisionOpen(false)}
              className="min-h-[44px] rounded-xl border-[#DCE6FA] px-4 text-[#06076A]"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={createUserMutation.isPending}
              className="min-h-[44px] rounded-xl border border-[#002CF3] bg-[#002CF3] px-5 text-xs font-semibold text-white hover:bg-[#06076A] sm:text-sm"
            >
              {createUserMutation.isPending ? 'Menyimpan...' : 'Simpan & Aktifkan Akun'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
