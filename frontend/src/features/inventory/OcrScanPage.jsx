import { zodResolver } from '@hookform/resolvers/zod'
import * as Checkbox from '@radix-ui/react-checkbox'
import {
  AlertTriangle,
  Camera,
  Check,
  Loader2,
  RotateCw,
  ShieldCheck,
  Upload,
  ZoomIn,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/Button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { FormField } from '@/components/ui/FormField'
import { getApotekerTheme } from '@/lib/apotekerTheme'
import { inventoryService, masterDataService } from '@/lib/serviceAdapter'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/useAuthStore'

const ocrVerifySchema = z.object({
  medicine_id: z.string().min(1, 'Pilih jenis obat.'),
  batch_number: z.string().trim().min(3, 'Nomor batch minimal 3 karakter.'),
  expiry_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Gunakan format YYYY-MM-DD.'),
  physical_qty: z.coerce
    .number({ message: 'Masukkan jumlah stok berupa angka.' })
    .int()
    .positive('Jumlah stok minimal 1.'),
  average_daily_usage: z.coerce
    .number({ message: 'Masukkan ADU berupa angka.' })
    .positive('Pemakaian harian minimal 1.'),
})

const MONTH_MAP = {
  JAN: '01',
  JANUARI: '01',
  FEB: '02',
  FEBRUARI: '02',
  MAR: '03',
  MARET: '03',
  APR: '04',
  APRIL: '04',
  MEI: '05',
  MAY: '05',
  JUN: '06',
  JUNI: '06',
  JUL: '07',
  JULI: '07',
  AGU: '08',
  AGUSTUS: '08',
  AUG: '08',
  SEP: '09',
  SEPTEMBER: '09',
  OKT: '10',
  OKTOBER: '10',
  OCT: '10',
  NOV: '11',
  NOVEMBER: '11',
  DES: '12',
  DESEMBER: '12',
  DEC: '12',
}

function parseOcrText(rawText) {
  const normalized = rawText.toUpperCase()

  // 1. Cari nomor batch berlabel (NO. BATCH, BATCH, LOT, BN, B.N)
  const labeledBatchMatch = normalized.match(
    /(?:NO\.?\s*BATCH|BATCH\s*NO\.?|BATCH|NO\.?\s*LOT|LOT\s*NO\.?|LOT|B\.?N\.?)\s*[:#.-]?\s*([A-Z0-9-]{4,18})/,
  )

  // Fallback jika kemasan tidak mencetak label "BATCH:", cari kode alfanumerik khas batch (kombinasi huruf+angka)
  let fallbackBatch = ''
  if (!labeledBatchMatch) {
    const candidates = normalized.match(/\b(?=[A-Z0-9-]*[A-Z])(?=[A-Z0-9-]*\d)[A-Z0-9-]{6,14}\b/g) || []
    const filtered = candidates.filter(
      (c) =>
        !/^(?:GTL|DKL|DBL|GKL|20\d{2}|10MG|500MG|200ML)/.test(c) &&
        !/^\d{4}-\d{2}-\d{2}$/.test(c),
    )
    fallbackBatch = filtered[0] || ''
  }

  // 2. Cari tanggal kedaluwarsa dengan berbagai format (YYYY-MM-DD, DD-MM-YYYY, MM/YYYY, MM/YY, MON YYYY)
  const dateYmdMatch = normalized.match(
    /(?:EXP\.?\s*DATE|EXPIRY|EXP|ED)\s*[:.-]?\s*(20\d{2})[-/.](\d{2})[-/.](\d{2})/,
  )
  const dateDmyMatch = normalized.match(
    /(?:EXP\.?\s*DATE|EXPIRY|EXP|ED)\s*[:.-]?\s*(\d{2})[-/.](\d{2})[-/.](20\d{2})/,
  )
  const dateMyFullMatch = normalized.match(
    /(?:EXP\.?\s*DATE|EXPIRY|EXP|ED)\s*[:.-]?\s*(\d{2})[-/.\s]+(20\d{2})/,
  )
  const dateMyShortMatch = normalized.match(
    /(?:EXP\.?\s*DATE|EXPIRY|EXP|ED)\s*[:.-]?\s*(\d{2})[-/.](\d{2})\b/,
  )
  const dateWordMonthMatch = normalized.match(
    /(?:EXP\.?\s*DATE|EXPIRY|EXP|ED)?\s*[:.-]?\s*(JANUARI|JAN|FEBRUARI|FEB|MARET|MAR|APRIL|APR|MEI|MAY|JUNI|JUN|JULI|JUL|AGUSTUS|AGU|AUG|SEPTEMBER|SEP|OKTOBER|OKT|OCT|NOVEMBER|NOV|DESEMBER|DES|DEC)\s*[-/.\s]*(20\d{2})/,
  )

  let expiryDate = ''
  if (dateYmdMatch) {
    expiryDate = `${dateYmdMatch[1]}-${dateYmdMatch[2]}-${dateYmdMatch[3]}`
  } else if (dateDmyMatch) {
    expiryDate = `${dateDmyMatch[3]}-${dateDmyMatch[2]}-${dateDmyMatch[1]}`
  } else if (dateMyFullMatch) {
    expiryDate = `${dateMyFullMatch[2]}-${dateMyFullMatch[1]}-28`
  } else if (dateWordMonthMatch) {
    const mm = MONTH_MAP[dateWordMonthMatch[1]] || '01'
    expiryDate = `${dateWordMonthMatch[2]}-${mm}-28`
  } else if (dateMyShortMatch) {
    const mm = Number(dateMyShortMatch[1])
    if (mm >= 1 && mm <= 12) {
      expiryDate = `20${dateMyShortMatch[2]}-${dateMyShortMatch[1]}-28`
    }
  }

  const batchNumber = labeledBatchMatch ? labeledBatchMatch[1] : fallbackBatch
  const confidence =
    batchNumber && expiryDate ? 'Tinggi' : batchNumber || expiryDate ? 'Sedang (Cek Ulang)' : 'Perlu Cek Ulang'

  return { batchNumber, expiryDate, confidence }
}

function loadImageElement(source) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const isFile = source instanceof Blob
    const objectUrl = isFile ? URL.createObjectURL(source) : null
    img.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      resolve(img)
    }
    img.onerror = (err) => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      reject(err)
    }
    img.src = isFile ? objectUrl : source
  })
}

async function preprocessImageForOcr(source, rotationDeg = 0) {
  const img = await loadImageElement(source)
  const scale = Math.min(2.2, Math.max(1, 1400 / Math.max(img.width, img.height)))
  const w = Math.round(img.width * scale)
  const h = Math.round(img.height * scale)

  const swapDims = rotationDeg === 90 || rotationDeg === 270
  const canvas = document.createElement('canvas')
  canvas.width = swapDims ? h : w
  canvas.height = swapDims ? w : h
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.save()
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((rotationDeg * Math.PI) / 180)
  ctx.filter = 'grayscale(100%) contrast(155%) brightness(105%)'
  ctx.drawImage(img, -w / 2, -h / 2, w, h)
  ctx.restore()

  return canvas.toDataURL('image/png')
}

/**
 * Menghasilkan gambar kemasan obat sintetis di browser agar fitur Tesseract OCR
 * dapat diuji langsung tanpa harus mencari foto eksternal.
 */
function generateSamplePackagingDataUrl() {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 360
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = '#0B1120'
  ctx.lineWidth = 4
  ctx.strokeRect(18, 18, 604, 324)

  ctx.fillStyle = '#0F766E'
  ctx.fillRect(18, 18, 604, 68)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 28px sans-serif'
  ctx.fillText('AMOXICILLIN 500 MG KAPLET', 38, 62)

  ctx.fillStyle = '#0B1120'
  ctx.font = 'bold 30px monospace'
  ctx.fillText('NO. BATCH: AMX-2611B', 42, 162)
  ctx.fillText('EXP: 2027-08-25', 42, 224)

  ctx.font = '20px sans-serif'
  ctx.fillStyle = '#475569'
  ctx.fillText('Simpan pada suhu di bawah 30 C', 42, 294)

  return canvas.toDataURL('image/png')
}

export function OcrScanPage() {
  const user = useAuthStore((s) => s.user)
  const theme = useMemo(() => getApotekerTheme(user), [user])
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const [previewUrl, setPreviewUrl] = useState(null)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [highContrast, setHighContrast] = useState(false)
  const [ocrStatus, setOcrStatus] = useState({
    running: false,
    progress: 0,
    rawText: '',
    confidence: null,
    error: null,
  })
  const [verifiedChecked, setVerifiedChecked] = useState(false)

  const masterQuery = useQuery({
    queryKey: ['master-data'],
    queryFn: () => masterDataService.getOverview(),
  })

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(ocrVerifySchema),
    defaultValues: {
      medicine_id: '1',
      batch_number: '',
      expiry_date: '',
      physical_qty: '500',
      average_daily_usage: '25',
    },
  })

  const saveMutation = useMutation({
    mutationFn: (values) =>
      inventoryService.createBatch(
        {
          ...values,
          input_source: 'ocr_verified',
          packaging_image_url: previewUrl,
        },
        user,
      ),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['inventory-batches'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      toast.success(`Batch ${created.batch_number} tersimpan dengan status OCR_VERIFIED.`)
      navigate('/apoteker/inventaris')
    },
    onError: (err) => {
      toast.error(err.message || 'Gagal menyimpan data hasil OCR.')
    },
  })

  async function runOcrOnImageSource(imageSource) {
    setVerifiedChecked(false)
    setOcrStatus({
      running: true,
      progress: 10,
      rawText: '',
      confidence: null,
      error: null,
    })

    try {
      const { createWorker } = await import('tesseract.js')
      const worker = await createWorker('eng', 1, {
        logger: (msg) => {
          if (msg.status === 'recognizing text') {
            setOcrStatus((prev) => ({
              ...prev,
              progress: Math.max(prev.progress, Math.min(95, Math.round(msg.progress * 100))),
            }))
          }
        },
      })

      const angles = [0, 90, 270, 180]
      let bestBatch = ''
      let bestExpiry = ''
      const collectedTexts = []

      for (let i = 0; i < angles.length; i++) {
        const angle = angles[i]
        const processedDataUrl = await preprocessImageForOcr(imageSource, angle)
        const {
          data: { text },
        } = await worker.recognize(processedDataUrl)

        const cleaned = text.trim()
        if (cleaned) {
          collectedTexts.push(angle === 0 ? cleaned : `[Rotasi ${angle}°]\n${cleaned}`)
        }

        const parsed = parseOcrText(text)
        if (!bestBatch && parsed.batchNumber) bestBatch = parsed.batchNumber
        if (!bestExpiry && parsed.expiryDate) bestExpiry = parsed.expiryDate

        // Jika sudah lengkap di orientasi awal, hentikan pemindaian orientasi lain
        if (bestBatch && bestExpiry) break
      }

      await worker.terminate()

      if (bestBatch) {
        setValue('batch_number', bestBatch, { shouldValidate: true })
      }
      if (bestExpiry) {
        setValue('expiry_date', bestExpiry, { shouldValidate: true })
      }

      const finalConfidence =
        bestBatch && bestExpiry
          ? 'Tinggi'
          : bestBatch || bestExpiry
            ? 'Sedang (Cek Ulang)'
            : 'Perlu Cek Ulang'

      setOcrStatus({
        running: false,
        progress: 100,
        rawText: collectedTexts.join('\n\n---\n\n'),
        confidence: finalConfidence,
        error: null,
      })

      if (bestBatch || bestExpiry) {
        toast.success('Ekstraksi teks kemasan selesai. Periksa ulang sebelum menyimpan.')
      } else {
        toast.warning('Teks terbaca tetapi pola Batch/EXP belum cocok. Isi manual di form kanan.')
      }
    } catch {
      setOcrStatus({
        running: false,
        progress: 0,
        rawText: '',
        confidence: 'Perlu Cek Ulang',
        error:
          'Mesin OCR gagal memproses gambar di browser. Anda tetap dapat mengisi kolom verifikasi secara manual.',
      })
    }
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      toast.error('Format berkas harus JPG atau PNG.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ukuran gambar maksimal 5 MB.')
      return
    }
    setRotation(0)
    setZoomLevel(1)
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    runOcrOnImageSource(file)
  }

  function handleUseSamplePackaging() {
    setRotation(0)
    setZoomLevel(1)
    const dataUrl = generateSamplePackagingDataUrl()
    setPreviewUrl(dataUrl)
    runOcrOnImageSource(dataUrl)
  }

  const medicines = masterQuery.data?.medicines || []

  return (
    <div className="flex flex-col gap-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">
            Pemindaian OCR Kemasan Obat
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Bandingkan foto kemasan asli dengan hasil ekstraksi otomatis. Penyimpanan dikunci
            hingga Apoteker mengonfirmasi kesesuaian fisik.
          </p>
        </div>

        <Badge
          variant="outline"
          className={cn(
            'rounded-full border px-3.5 py-1.5 font-mono text-xs',
            theme.pillBg,
            theme.pillBorder,
            theme.pillText,
          )}
        >
          <ShieldCheck className="size-3.5 text-[#0F172A]" aria-hidden="true" />
          <span>GERBANG VERIFIKASI APOTEKER</span>
        </Badge>
      </div>

      {/* OCR Verification Split-Card */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Image Capture + Preview + Zoom */}
        <Card className="min-w-0 rounded-3xl border-slate-200/70 shadow-none lg:col-span-6">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold',
                  theme.railActiveCircle,
                )}
              >
                1
              </span>
              <div>
                <CardTitle className="text-base font-bold text-ink">
                  Foto Kemasan Obat
                </CardTitle>
                <CardDescription className="text-xs text-ink-muted">
                  Unggah area cetak nomor batch dan tanggal kedaluwarsa
                </CardDescription>
              </div>
            </div>

            {previewUrl && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="min-h-[44px] rounded-full border-slate-300 px-3.5 text-xs font-semibold text-ink hover:bg-mist"
                >
                  <RotateCw className="size-4" aria-hidden="true" />
                  <span>Putar 90°</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setHighContrast((c) => !c)}
                  aria-pressed={highContrast}
                  className={cn(
                    'min-h-[44px] rounded-full border-slate-300 px-3.5 text-xs font-semibold hover:bg-mist',
                    highContrast ? 'border-ink bg-ink text-white hover:bg-slate-800' : 'text-ink',
                  )}
                >
                  <span>{highContrast ? 'Kontras: Tinggi' : 'Kontras Tinggi'}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setZoomLevel((z) => (z === 1 ? 1.75 : z === 1.75 ? 2.5 : 1))
                  }
                  aria-pressed={zoomLevel > 1}
                  className="min-h-[44px] rounded-full border-slate-300 px-3.5 text-xs font-semibold text-ink hover:bg-mist"
                >
                  <ZoomIn className="size-4" aria-hidden="true" />
                  <span>
                    {zoomLevel === 1 ? 'Zoom 1.75x' : zoomLevel === 1.75 ? 'Zoom 2.5x' : 'Reset 1x'}
                  </span>
                </Button>
              </div>
            )}
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2.5">
              <label
                className={cn(
                  'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm',
                  theme.solidBtn,
                )}
              >
                <Upload className="size-4" aria-hidden="true" />
                <span>Unggah Foto JPG/PNG</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              <Button
                variant="outline"
                onClick={handleUseSamplePackaging}
                className={cn(
                  'min-h-[44px] rounded-full border-slate-200 bg-white px-4 font-semibold text-ink',
                  theme.outlineHover,
                )}
              >
                <Camera className={cn('size-4', theme.pillText)} aria-hidden="true" />
                <span>Uji dengan Contoh Kemasan</span>
              </Button>
            </div>

            <div className="max-h-[460px] min-h-[280px] overflow-auto rounded-2xl border border-slate-200/80 bg-mist p-3.5">
              {previewUrl ? (
                <div
                  className="mx-auto flex items-center justify-center"
                  style={{
                    width: `${zoomLevel * 100}%`,
                    minWidth: '100%',
                  }}
                >
                  <img
                    src={previewUrl}
                    alt="Pratinjau kemasan obat untuk verifikasi nomor batch dan kedaluwarsa"
                    style={{
                      transform: `rotate(${rotation}deg)`,
                      filter: highContrast ? 'grayscale(100%) contrast(175%) brightness(108%)' : 'none',
                    }}
                    className={cn(
                      'w-full rounded-xl border border-slate-200 bg-white object-contain transition-all duration-150',
                      zoomLevel === 1 ? 'max-h-[410px]' : '',
                    )}
                  />
                </div>
              ) : (
                <div className="flex h-60 flex-col items-center justify-center gap-2 text-center">
                  <div className="flex size-12 items-center justify-center rounded-full border border-slate-200 bg-white text-ink-muted">
                    <Camera className="size-5" aria-hidden="true" />
                  </div>
                  <p className="font-heading text-sm font-bold text-ink">
                    Belum ada foto kemasan dipilih
                  </p>
                  <p className="max-w-xs text-xs leading-relaxed text-ink-muted">
                    Unggah foto area cetak BATCH &amp; EXP atau klik tombol Contoh Kemasan untuk
                    menguji ekstraksi Tesseract OCR.
                  </p>
                </div>
              )}
            </div>

            {ocrStatus.running && (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-mist p-3.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-ink">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className={cn('size-4 animate-spin', theme.pillText)} aria-hidden="true" />
                    <span>Memproses ekstraksi teks OCR...</span>
                  </span>
                  <span className={cn('font-mono', theme.pillText)}>{ocrStatus.progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={cn('h-full rounded-full transition-all duration-150', theme.progressFill)}
                    style={{ width: `${ocrStatus.progress}%` }}
                  />
                </div>
              </div>
            )}

            {ocrStatus.error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-medium text-status-warning"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{ocrStatus.error}</span>
              </div>
            )}

            {ocrStatus.rawText && (
              <div className="rounded-2xl border border-slate-200/80 bg-mist p-4">
                <div
                  className={cn(
                    'mb-1.5 font-mono text-[11px] font-semibold tracking-wider',
                    theme.pillText,
                  )}
                >
                  TEKS MENTAH TERBACA (OCR RAW OUTPUT)
                </div>
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-ink">
                  {ocrStatus.rawText}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Side-by-Side Verification Form + Mandatory Gate */}
        <Card className="min-w-0 rounded-3xl border-slate-200/70 shadow-none lg:col-span-6">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold',
                  theme.railActiveCircle,
                )}
              >
                2
              </span>
              <div>
                <CardTitle className="text-base font-bold text-ink">
                  Verifikasi Data Batch
                </CardTitle>
                <CardDescription className="text-xs text-ink-muted">
                  Cocokkan hasil bacaan mesin dengan label fisik obat
                </CardDescription>
              </div>
            </div>

            {ocrStatus.confidence && (
              <Badge variant={ocrStatus.confidence === 'Tinggi' ? 'safe' : 'warning'}>
                Keyakinan OCR: {ocrStatus.confidence}
              </Badge>
            )}
          </CardHeader>

          <CardContent className="pt-5">
            <form
              onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
              noValidate
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="ocr-med" className="block text-sm font-medium text-ink">
                  Jenis Obat
                </label>
                <select
                  id="ocr-med"
                  {...register('medicine_id')}
                  className={cn(
                    'min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-ink',
                    theme.inputFocus,
                  )}
                >
                  {medicines.map((med) => (
                    <option key={med.id} value={med.id}>
                      {med.generic_name} {med.strength} ({med.unit})
                    </option>
                  ))}
                </select>
              </div>

              <FormField
                id="ocr-batch"
                label="Nomor Batch Hasil Ekstraksi"
                placeholder="Contoh: AMX-2611B"
                inputClassName="rounded-xl font-mono uppercase"
                error={errors.batch_number?.message}
                {...register('batch_number')}
              />

              <FormField
                id="ocr-expiry"
                type="date"
                label="Tanggal Kedaluwarsa Hasil Ekstraksi"
                inputClassName="rounded-xl"
                error={errors.expiry_date?.message}
                {...register('expiry_date')}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="ocr-qty"
                  type="number"
                  label="Jumlah Unit Diterima"
                  inputClassName="rounded-xl"
                  error={errors.physical_qty?.message}
                  {...register('physical_qty')}
                />
                <FormField
                  id="ocr-adu"
                  type="number"
                  label="Pemakaian Harian (ADU)"
                  inputClassName="rounded-xl"
                  error={errors.average_daily_usage?.message}
                  {...register('average_daily_usage')}
                />
              </div>

              {/* Gerbang Validasi Wajib Apoteker */}
              <div
                className={cn(
                  'rounded-2xl border p-4 transition-colors',
                  verifiedChecked
                    ? theme.featuredCard
                    : 'border-slate-200 bg-[#F9FAFB] text-[#0F172A]',
                )}
              >
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
                  <Checkbox.Root
                    id="ocr-confirm-gate"
                    checked={verifiedChecked}
                    onCheckedChange={(val) => setVerifiedChecked(Boolean(val))}
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border border-slate-400 bg-white data-[state=checked]:border-[#0F172A] data-[state=checked]:bg-[#0F172A]"
                  >
                    <Checkbox.Indicator className="text-white">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                    </Checkbox.Indicator>
                  </Checkbox.Root>
                  <span className="text-sm font-medium leading-snug text-ink">
                    Saya telah memverifikasi kesesuaian Nomor Batch dan Tanggal Kedaluwarsa pada
                    form ini dengan foto fisik kemasan.
                  </span>
                </label>
              </div>

              <Button
                type="submit"
                className={cn('min-h-[48px] w-full rounded-full font-semibold', theme.solidBtn)}
                disabled={!verifiedChecked || saveMutation.isPending}
              >
                {saveMutation.isPending
                  ? 'Menyimpan...'
                  : 'Simpan ke Inventaris (OCR_VERIFIED)'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
