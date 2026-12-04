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
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">
            Master Obat &amp; Jaringan Puskesmas
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Atribut golongan regulasi obat, geolokasi fasilitas, serta pengelolaan akun petugas
            terbatas oleh Admin Dinkes.
          </p>
        </div>
        <span className="inline-flex items-center rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-3.5 py-2 font-mono text-xs font-semibold text-indigo-700">
          {USE_MOCK ? '[DATA SIMULASI] · REGULASI & PROVISIONING' : 'REGULASI & PROVISIONING'}
        </span>
      </div>

      {/* Compact Summary Strip (4 Kolom) */}
      <section aria-label="Ringkasan master data">
        <h2 className="sr-only">Ringkasan Master Data</h2>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-slate-200/80 bg-slate-200/70 shadow-card lg:grid-cols-4">
          <div className="bg-white p-4 sm:p-5">
            <div className="text-xs font-medium text-ink-muted">Puskesmas Terdaftar</div>
            <div className="mt-1 font-heading text-2xl font-bold tabular-nums text-[#16324F] sm:text-3xl">
              {puskesmasFacilities.length}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Fasilitas tingkat pertama aktif</div>
          </div>

          <div className="bg-white p-4 sm:p-5">
            <div className="text-xs font-medium text-ink-muted">Master Obat</div>
            <div className="mt-1 font-heading text-2xl font-bold tabular-nums text-status-safe sm:text-3xl">
              {medicines.length}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Terklasifikasi golongan regulasi</div>
          </div>

          <div className="bg-white p-4 sm:p-5">
            <div className="text-xs font-medium text-ink-muted">Item Cold Chain</div>
            <div className="mt-1 font-heading text-2xl font-bold tabular-nums text-indigo-700 sm:text-3xl">
              {coldChainCount}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Wajib suhu 2-8C selama transit</div>
          </div>

          <div className="bg-white p-4 sm:p-5">
            <div className="text-xs font-medium text-ink-muted">Petugas Aktif</div>
            <div className="mt-1 font-heading text-2xl font-bold tabular-nums text-indigo-700 sm:text-3xl">
              {activeStaffCount}
            </div>
            <div className="mt-1 text-xs text-ink-muted">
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
            className="inline-flex max-w-full flex-wrap gap-1 self-start rounded-2xl border border-slate-200/80 bg-[#F1F5F9] p-1 sm:rounded-full"
          >
            <Tabs.Trigger
              value="medicines"
              className="min-h-[44px] rounded-full border border-transparent px-4 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-ink data-[state=active]:border-[#C7D2FE] data-[state=active]:bg-[#EEF2FF] data-[state=active]:text-indigo-700 data-[state=active]:shadow-card sm:text-sm"
            >
              Master Obat ({medicines.length})
            </Tabs.Trigger>
            <Tabs.Trigger
              value="facilities"
              className="min-h-[44px] rounded-full border border-transparent px-4 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-ink data-[state=active]:border-[#C7D2FE] data-[state=active]:bg-[#EEF2FF] data-[state=active]:text-indigo-700 data-[state=active]:shadow-card sm:text-sm"
            >
              Fasilitas Kesehatan ({facilities.length})
            </Tabs.Trigger>
            <Tabs.Trigger
              value="staff"
              className="min-h-[44px] rounded-full border border-transparent px-4 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-ink data-[state=active]:border-[#C7D2FE] data-[state=active]:bg-[#EEF2FF] data-[state=active]:text-indigo-700 data-[state=active]:shadow-card sm:text-sm"
            >
              Manajemen Akun Petugas ({staffUsers.length})
            </Tabs.Trigger>
          </Tabs.List>

          {/* Tab 1: Master Obat */}
          <Tabs.Content value="medicines" className="data-[state=active]:animate-tab-enter focus:outline-none">
            <Card className="overflow-hidden rounded-[24px]">
              <CardContent className="p-0">
                {!isSmOrUp ? (
                  <div className="flex flex-col gap-2.5 p-4">
                    {medicines.map((med) => (
                      <article
                        key={med.id}
                        className="flex flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#16324F]">
                            {med.sku_code}
                          </span>
                          <span className="text-xs font-medium text-ink-muted">
                            {formatRegulatoryClass(med.regulatory_class)}
                          </span>
                        </div>
                        <div>
                          <h3 className="font-heading text-sm font-bold text-ink">
                            {med.generic_name} {med.strength}
                          </h3>
                          <p className="text-xs text-ink-muted">
                            Bentuk {med.dosage_form} &middot; Satuan {med.unit}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {med.storage_condition === 'cold_chain_2_8c' ? (
                            <ColdChainBadge />
                          ) : (
                            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-ink">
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
                        <tr className="border-b border-slate-200/80 bg-[#F8FAFC]">
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted"
                          >
                            SKU
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted"
                          >
                            Nama Generik &amp; Sediaan
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted"
                          >
                            Golongan Regulasi
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted"
                          >
                            Syarat Penyimpanan &amp; SOP
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {medicines.map((med) => (
                          <tr
                            key={med.id}
                            className="border-l-2 border-l-transparent transition-colors hover:border-l-indigo-600 hover:bg-[#EEF2FF]/45"
                          >
                            <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#16324F]">
                              {med.sku_code}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-ink">
                                {med.generic_name} {med.strength}
                              </div>
                              <div className="text-xs text-ink-muted">
                                Bentuk {med.dosage_form} &middot; Satuan {med.unit}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-xs font-medium text-ink">
                              {formatRegulatoryClass(med.regulatory_class)}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap gap-1.5">
                                {med.storage_condition === 'cold_chain_2_8c' ? (
                                  <ColdChainBadge />
                                ) : (
                                  <span className="rounded-full border border-slate-200 bg-mist px-2.5 py-0.5 text-xs font-medium text-ink">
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
            <Card className="overflow-hidden rounded-[24px]">
              <CardContent className="p-0">
                {!isSmOrUp ? (
                  <div className="flex flex-col gap-2.5 p-4">
                    {facilities.map((fac) => (
                      <article
                        key={fac.id}
                        className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#16324F]">
                            {fac.code}
                          </span>
                          <span className="font-mono text-[11px] text-ink-muted">
                            {fac.latitude.toFixed(4)}, {fac.longitude.toFixed(4)}
                          </span>
                        </div>
                        <div>
                          <h3 className="font-heading text-sm font-bold text-ink">{fac.name}</h3>
                          <p className="text-xs text-ink-muted">{fac.phone}</p>
                        </div>
                        <div className="border-t border-slate-200/70 pt-2 text-xs text-ink-muted">
                          <span className="font-medium text-ink">{fac.district}</span> &middot;{' '}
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
                        <tr className="border-b border-slate-200/80 bg-[#F8FAFC]">
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted"
                          >
                            Kode Unit
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted"
                          >
                            Nama Fasilitas
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted"
                          >
                            Kecamatan &amp; Alamat
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted"
                          >
                            Koordinat
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {facilities.map((fac) => (
                          <tr
                            key={fac.id}
                            className="border-l-2 border-l-transparent transition-colors hover:border-l-indigo-600 hover:bg-[#EEF2FF]/45"
                          >
                            <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#16324F]">
                              {fac.code}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-ink">{fac.name}</div>
                              <div className="text-xs text-ink-muted">{fac.phone}</div>
                            </td>
                            <td className="px-4 py-3.5 text-ink-muted">
                              <div className="font-medium text-ink">{fac.district}</div>
                              <div className="text-xs text-ink-muted">{fac.address}</div>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs text-ink-muted">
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
            <Card className="overflow-hidden rounded-[24px]">
              <div className="flex flex-col gap-3 border-b border-slate-100 p-5 xl:flex-row xl:items-center xl:justify-between">
                <div className="min-w-0 xl:max-w-lg">
                  <h3 className="font-heading text-base font-bold text-ink">
                    Daftar Akun Petugas Operasional
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Pendaftaran akun bersifat tertutup oleh Dinas Kesehatan. Penonaktifan hanya
                    mengunci akses login tanpa menghapus rekam jejak transaksi.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 xl:shrink-0">
                  <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-initial">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                    />
                    <input
                      id="staff-search"
                      type="search"
                      aria-label="Cari nama, email dinas, atau NIP SIPA petugas"
                      value={staffSearch}
                      onChange={(e) => setStaffSearch(e.target.value)}
                      placeholder="Cari nama, email, NIP/SIPA..."
                      className="min-h-[44px] w-full rounded-full border border-slate-200 bg-[#F6F7F9] pl-9 pr-4 text-xs text-ink placeholder:text-ink-muted focus:border-indigo-500 focus:bg-white"
                    />
                  </div>

                  <select
                    id="staff-role-filter"
                    aria-label="Filter role akun petugas"
                    value={staffRoleFilter}
                    onChange={(e) => setStaffRoleFilter(e.target.value)}
                    className="min-h-[44px] rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-ink focus:border-indigo-500"
                  >
                    <option value="all">Semua Role</option>
                    <option value="apoteker">Apoteker</option>
                    <option value="kurir">Kurir</option>
                  </select>

                  <Button
                    type="button"
                    onClick={handleOpenProvisionModal}
                    className="min-h-[44px] rounded-full border border-indigo-600 bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    + Daftarkan Petugas
                  </Button>
                </div>
              </div>

              <CardContent className="p-0">
                {usersQuery.isLoading ? (
                  <div className="p-5 text-xs text-ink-muted">Memuat daftar akun petugas...</div>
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
                          className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="truncate font-heading text-sm font-bold text-ink">
                                {staff.name}
                              </h4>
                              <p className="truncate font-mono text-xs text-ink-muted">
                                {staff.email}
                              </p>
                            </div>
                            <span
                              className={cn(
                                'shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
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
                                'rounded-full border px-2.5 py-0.5 font-semibold',
                                staff.role === 'apoteker'
                                  ? 'border-[#C7D2FE] bg-[#EEF2FF] text-indigo-700'
                                  : 'border-slate-200 bg-white text-slate-700',
                              )}
                            >
                              {staff.role === 'apoteker' ? 'Apoteker' : 'Kurir'}
                            </span>
                            <span className="font-mono text-ink-muted">
                              {staff.nip_sipa || '-'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
                            <div className="text-xs text-ink-muted">
                              <span className="font-medium text-ink">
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
                              className="min-h-[44px] rounded-full px-4 text-xs font-semibold"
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
                        <tr className="border-b border-slate-200/80 bg-[#F8FAFC]">
                          <th
                            scope="col"
                            className="px-3 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted lg:px-4"
                          >
                            Nama &amp; Email Dinas
                          </th>
                          <th
                            scope="col"
                            className="px-3 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted lg:px-4"
                          >
                            Role
                          </th>
                          <th
                            scope="col"
                            className="px-3 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted lg:px-4"
                          >
                            NIP / SIPA
                          </th>
                          <th
                            scope="col"
                            className="px-3 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted lg:px-4"
                          >
                            Penempatan Fasilitas
                          </th>
                          <th
                            scope="col"
                            className="px-3 py-3 font-heading text-xs font-bold uppercase tracking-wider text-ink-muted lg:px-4"
                          >
                            Status
                          </th>
                          <th
                            scope="col"
                            className="px-3 py-3 text-right font-heading text-xs font-bold uppercase tracking-wider text-ink-muted lg:px-4"
                          >
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredStaff.map((staff) => {
                          const isActive = staff.is_active !== false
                          const isBusy =
                            toggleStatusMutation.isPending && pendingUserId === staff.id
                          return (
                            <tr
                              key={staff.id}
                              className="border-l-2 border-l-transparent transition-colors hover:border-l-indigo-600 hover:bg-[#EEF2FF]/45"
                            >
                              <td className="px-3 py-3.5 align-middle lg:px-4">
                                <div className="font-semibold text-ink">{staff.name}</div>
                                <div className="font-mono text-xs text-ink-muted">
                                  {staff.email}
                                </div>
                              </td>
                              <td className="px-3 py-3.5 align-middle lg:px-4">
                                <span
                                  className={cn(
                                    'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                                    staff.role === 'apoteker'
                                      ? 'border-[#C7D2FE] bg-[#EEF2FF] text-indigo-700'
                                      : 'border-slate-200 bg-[#F8FAFC] text-slate-700',
                                  )}
                                >
                                  {staff.role === 'apoteker' ? 'Apoteker' : 'Kurir'}
                                </span>
                              </td>
                              <td className="px-3 py-3.5 align-middle font-mono text-xs font-semibold text-[#16324F] lg:px-4">
                                {staff.nip_sipa || '-'}
                              </td>
                              <td className="px-3 py-3.5 align-middle lg:px-4">
                                {staff.role === 'kurir' ? (
                                  <span className="font-mono text-xs font-semibold text-ink-muted">
                                    Lintas Unit
                                  </span>
                                ) : (
                                  <div>
                                    <div className="font-mono text-xs font-semibold text-[#16324F]">
                                      {staff.facility?.code || '-'}
                                    </div>
                                    <div className="text-xs text-ink-muted">
                                      {staff.facility?.name || 'Belum ditetapkan'}
                                    </div>
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-3.5 align-middle lg:px-4">
                                <span
                                  className={cn(
                                    'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                                    isActive
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                      : 'border-red-200 bg-red-50 text-status-critical',
                                  )}
                                >
                                  {isActive ? 'Aktif' : 'Nonaktif'}
                                </span>
                                {!isActive && staff.deactivated_at && (
                                  <div className="mt-0.5 font-mono text-[10px] text-ink-muted">
                                    {formatDateTimeID(staff.deactivated_at)}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-3.5 text-right align-middle lg:px-4">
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
                                    'min-h-[44px] rounded-full px-4 text-xs font-semibold',
                                    !isActive &&
                                      'border-[#C7D2FE] bg-[#EEF2FF] text-indigo-700 hover:bg-indigo-100',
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
        description="Registrasi resmi akun Apoteker Puskesmas atau Kurir Logistik oleh Admin Dinkes."
      >
        <form
          onSubmit={handleSubmit((values) => createUserMutation.mutate(values))}
          noValidate
          className="flex flex-col gap-4"
        >
          <FormField
            id="staff-name"
            label="Nama Lengkap"
            placeholder="Contoh: Apt. Sari Wulandari, S.Farm"
            error={errors.name?.message}
            {...register('name')}
          />

          <FormField
            id="staff-email"
            type="email"
            label="Email Dinas"
            placeholder="Contoh: apoteker.gayamsari@palung.local"
            error={errors.email?.message}
            {...register('email')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="staff-nip-sipa"
              label="NIP / Nomor SIPA"
              placeholder="Contoh: SIPA-3374/2026/0991"
              inputClassName="font-mono"
              error={errors.nip_sipa?.message}
              {...register('nip_sipa')}
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="staff-role" className="block text-sm font-medium text-slate-900">
                Role Petugas
              </label>
              <select
                id="staff-role"
                {...register('role', {
                  onChange: (e) => handleRoleChange(e.target.value),
                })}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500"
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
            <label htmlFor="staff-facility" className="block text-sm font-medium text-slate-900">
              Penempatan Puskesmas
            </label>
            <select
              id="staff-facility"
              disabled={watchedRole === 'kurir'}
              aria-invalid={errors.facility_id ? 'true' : undefined}
              {...register('facility_id')}
              className={cn(
                'min-h-[44px] w-full rounded-xl border px-3 text-sm transition-colors',
                watchedRole === 'kurir'
                  ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500'
                  : 'border-slate-300 bg-white text-slate-900 focus:border-indigo-500',
              )}
            >
              {watchedRole === 'kurir' ? (
                <option value="">Lintas Unit (Tidak terikat 1 Puskesmas)</option>
              ) : (
                <>
                  <option value="">Pilih Puskesmas penempatan...</option>
                  {puskesmasFacilities.map((fac) => (
                    <option key={fac.id} value={String(fac.id)}>
                      {fac.code} &middot; {fac.name}
                    </option>
                  ))}
                </>
              )}
            </select>
            {watchedRole === 'kurir' && (
              <p className="text-xs text-ink-muted">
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
              <label htmlFor="staff-password" className="block text-sm font-medium text-slate-900">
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
                className="min-h-[44px] rounded-full border-[#C7D2FE] bg-[#EEF2FF] px-3.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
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
                'min-h-[44px] w-full rounded-xl border bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-500',
                errors.temp_password
                  ? 'border-status-critical focus:border-status-critical'
                  : 'border-slate-300 focus:border-indigo-500',
              )}
            />
            {errors.temp_password?.message && (
              <p role="alert" className="text-xs font-medium text-status-critical">
                {errors.temp_password.message}
              </p>
            )}
            <p className="rounded-2xl border border-[#C7D2FE] bg-[#EEF2FF]/70 px-3.5 py-2.5 text-xs text-indigo-900">
              Catatan keamanan: Petugas wajib mengganti kata sandi sementara ini saat login
              pertama.
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setProvisionOpen(false)}
              className="min-h-[44px] rounded-full px-4"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={createUserMutation.isPending}
              className="min-h-[44px] rounded-full border border-indigo-600 bg-indigo-600 px-5 text-xs font-semibold text-white hover:bg-indigo-700 sm:text-sm"
            >
              {createUserMutation.isPending ? 'Menyimpan...' : 'Simpan & Aktifkan Akun'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
