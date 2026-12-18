import { zodResolver } from '@hookform/resolvers/zod'
import * as Checkbox from '@radix-ui/react-checkbox'
import { useReducedMotion } from 'framer-motion'
import {
  AlertTriangle,
  Camera,
  Check,
  Info,
  Loader2,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Upload,
  ZoomIn,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useRef, useState } from 'react'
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
  JANUARY: '01',
  FEB: '02',
  FEBRUARI: '02',
  FEBRUARY: '02',
  MAR: '03',
  MARET: '03',
  MARCH: '03',
  APR: '04',
  APRIL: '04',
  MEI: '05',
  MAY: '05',
  JUN: '06',
  JUNI: '06',
  JUNE: '06',
  JUL: '07',
  JULI: '07',
  JULY: '07',
  AGU: '08',
  AGT: '08',
  AGUSTUS: '08',
  AUG: '08',
  AUGUST: '08',
  SEP: '09',
  SEPT: '09',
  SEPTEMBER: '09',
  OKT: '10',
  OKTOBER: '10',
  OCT: '10',
  OCTOBER: '10',
  NOV: '11',
  NOP: '11',
  NOVEMBER: '11',
  NOPEMBER: '11',
  DES: '12',
  DESEMBER: '12',
  DEC: '12',
  DECEMBER: '12',
}

const MONTH_NAMES_PATTERN = Object.keys(MONTH_MAP)
  .sort((a, b) => b.length - a.length)
  .join('|')

const MEDICINE_ALIASES = {
  amoksisilin: 'amoxicillin',
  amoxicilin: 'amoxicillin',
  parasetamol: 'paracetamol',
  sanmol: 'paracetamol',
  panadol: 'paracetamol',
  biogesic: 'paracetamol',
  kodein: 'codeine',
  glucophage: 'metformin',
  lantus: 'insulin',
}

function pad2(val) {
  return String(val).padStart(2, '0')
}

function toFullYear(yearStr) {
  return yearStr.length === 2 ? `20${yearStr}` : yearStr
}

function formatValidDate(yearStr, monthStr, dayStr = null) {
  const year = Number(toFullYear(yearStr))
  const month = Number(monthStr)
  if (year < 2015 || year > 2045 || month < 1 || month > 12) return ''
  const maxDay = new Date(year, month, 0).getDate()
  const day = dayStr ? Number(dayStr) : maxDay
  if (day < 1 || day > maxDay) return ''
  return `${year}-${pad2(month)}-${pad2(day)}`
}

function extractExpiryDate(normalizedText) {
  const expPrefix =
    '(?:EXP\\.?\\s*DATE|EXPIRY\\s*DATE|EXPIRY|EXP|E\\.?D\\.?|TGL\\.?\\s*(?:K[AE]DALU[WV]ARS[A-Z]*|DALU[WV]ARS[A-Z]*)|K[AE]DALU[WV]ARS[A-Z]*|DALU[WV]ARS[A-Z]*|BAIK\\s*DIGUNAKAN\\s*SEBELUM|BAIK\\s*SEBELUM|USE\\s*BEFORE)'
  const sep = '\\s*[:;#=.*|\\-]*\\s*'
  // Perbaiki huruf O yang sering terbaca menggantikan angka 0 pada token tanggal (mis. O1 JUN 21 -> 01 JUN 21)
  const dateCleanText = normalizedText.replace(
    new RegExp(`\\b([O0-3]?[O0-9])(\\s*[-/.\\s]+(?:${MONTH_NAMES_PATTERN}))`, 'g'),
    (_, d, rest) => `${d.replaceAll('O', '0')}${rest}`,
  )

  const hasMfgKeyword = /\b(?:MFG|MFD|PROD\.?\s*DATE|TGL\.?\s*PRODUK[A-Z]*|TGL\.?\s*PROD|PRODUK[A-Z]*)\b/.test(
    dateCleanText,
  )

  // Kumpulkan seluruh kandidat tanggal valid dari teks (termasuk tahun 2 digit seperti 01 JUN 21)
  const allDates = []
  const nonMfgLines = dateCleanText
    .split(/\r?\n/)
    .filter((line) => !/\b(?:MFG|MFD|PROD\.?\s*DATE|TGL\.?\s*PRODUK[A-Z]*|TGL\.?\s*PROD|PRODUK[A-Z]*|DOM)\b/.test(line))
    .join('\n')

  for (const m of nonMfgLines.matchAll(/\b(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(20\d{2}|[1-4]\d)\b/g)) {
    const d = formatValidDate(m[3], m[2], m[1])
    if (d) allDates.push(d)
  }

  const wordRegex = new RegExp(
    `\\b(?:(\\d{1,2})[-/.\\s]*)?(${MONTH_NAMES_PATTERN})[-/.\\s]+(20\\d{2}|[1-4]\\d)\\b`,
    'g',
  )
  for (const m of nonMfgLines.matchAll(wordRegex)) {
    const mm = MONTH_MAP[m[2]]
    const d = formatValidDate(m[3], mm, m[1] || null)
    if (d) allDates.push(d)
  }

  for (const m of nonMfgLines.matchAll(/\b(0[1-9]|1[0-2])\s*[-/]\s*(20\d{2}|[1-4]\d)\b/g)) {
    const d = formatValidDate(m[2], m[1])
    if (d) allDates.push(d)
  }

  const latestAllDate = allDates.length ? [...allDates].sort()[allDates.length - 1] : ''

  // 1. Tanggal berlabel EXP/ED/Daluwarsa
  let labeledDate = ''
  const ymdLabeled = dateCleanText.match(
    new RegExp(`${expPrefix}${sep}(20\\d{2})\\s*[-/.]\\s*(\\d{1,2})\\s*[-/.]\\s*(\\d{1,2})`),
  )
  if (ymdLabeled) {
    labeledDate = formatValidDate(ymdLabeled[1], ymdLabeled[2], ymdLabeled[3])
  }

  if (!labeledDate) {
    const dmyLabeled = dateCleanText.match(
      new RegExp(`${expPrefix}${sep}(\\d{1,2})\\s*[-/.]\\s*(\\d{1,2})\\s*[-/.]\\s*(20\\d{2}|\\d{2})\\b`),
    )
    if (dmyLabeled) {
      labeledDate = formatValidDate(dmyLabeled[3], dmyLabeled[2], dmyLabeled[1])
    }
  }

  if (!labeledDate) {
    const dWordLabeled = dateCleanText.match(
      new RegExp(`${expPrefix}${sep}(\\d{1,2})?[-/.\\s]*(${MONTH_NAMES_PATTERN})[-/.\\s]+(20\\d{2}|\\d{2})\\b`),
    )
    if (dWordLabeled) {
      const mm = MONTH_MAP[dWordLabeled[2]]
      labeledDate = formatValidDate(dWordLabeled[3], mm, dWordLabeled[1] || null)
    }
  }

  if (!labeledDate) {
    const ymLabeled = dateCleanText.match(
      new RegExp(`${expPrefix}${sep}(20\\d{2})\\s*[-/.\\s]+(\\d{1,2})\\b`),
    )
    if (ymLabeled) {
      labeledDate = formatValidDate(ymLabeled[1], ymLabeled[2])
    }
  }

  if (!labeledDate) {
    const myLabeled = dateCleanText.match(
      new RegExp(`${expPrefix}${sep}(\\d{1,2})\\s*[-/.\\s]+(20\\d{2}|\\d{2})\\b`),
    )
    if (myLabeled) {
      labeledDate = formatValidDate(myLabeled[2], myLabeled[1])
    }
  }

  // Jika cetakan pabrik bergeser vertikal (Tgl. Produksi sejajar label Daluwarsa), pilih tanggal paling akhir
  if (labeledDate) {
    if (latestAllDate && latestAllDate > labeledDate && hasMfgKeyword) {
      return { date: latestAllDate, isLabeled: true }
    }
    return { date: labeledDate, isLabeled: true }
  }

  // 2. Fallback tanpa label EXP/ED: gunakan tanggal paling akhir
  if (latestAllDate) {
    return { date: latestAllDate, isLabeled: false }
  }

  return { date: '', isLabeled: false }
}

function editDistance(a, b) {
  const m = a.length
  const n = b.length
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    }
  }
  return dp[m][n]
}

function matchMedicineFromText(rawText, medicines = []) {
  if (!rawText || !medicines.length) return null
  let searchable = rawText.toLowerCase()
  for (const [alias, canonical] of Object.entries(MEDICINE_ALIASES)) {
    searchable = searchable.replaceAll(alias, canonical)
  }

  const normalizedOcr = searchable
    .replaceAll('0', 'o')
    .replaceAll('1', 'l')
    .replaceAll('5', 's')
  const words = normalizedOcr.match(/[a-z]{4,}/g) || []

  for (const med of medicines) {
    const generic = (med.generic_name || '').toLowerCase()
    const firstWord = generic.split(/\s+/)[0]
    if (generic && (searchable.includes(generic) || normalizedOcr.includes(generic))) return med
    if (firstWord && firstWord.length >= 5 && (searchable.includes(firstWord) || normalizedOcr.includes(firstWord))) {
      return med
    }
    if (firstWord && firstWord.length >= 6) {
      const maxDist = firstWord.length >= 8 ? 2 : 1
      for (const word of words) {
        if (Math.abs(word.length - firstWord.length) <= maxDist && editDistance(word, firstWord) <= maxDist) {
          return med
        }
      }
    }
  }
  return null
}

function parseOcrText(rawText, medicines = [], { allowFallbackBatch = true } = {}) {
  const normalized = rawText.toUpperCase()

  // 1. Cari nomor batch berlabel (NO. BATCH, BATCH NO, B.NO, BN, NO. LOT, LOT, BETS, KODE PROD)
  const labeledBatchRegex =
    /(?:NO\.?\s*(?:BATCH|BATH|BATOH|BETS|LOT)|(?:BATCH|BATH|BATOH|BETS|LOT)\s*(?:NO\.?|NUM\.?)?|B\.?\s*N\.?|B\.?\s*NO\.?|KODE\s*PROD(?:UKSI)?)\s*[:;#=.*|-]*\s*([A-Z0-9][A-Z0-9./-]*(?:[ \t]+[0-9]{2,5})?)/g
  let validLabeledBatch = ''
  for (const match of normalized.matchAll(labeledBatchRegex)) {
    const candidate = (match[1] || '').replace(/\s+/g, '').replace(/[.,-]+$/, '')
    if (
      candidate.length >= 4 &&
      !/^(?:EXP|EXPIRY|DATE|MFG|MFD|HET|LIHAT|FIHAT|EHAT|STRIP|BLISTER|SEE|TGL|PRODUKSI|DALUWARSA)$/.test(
        candidate,
      ) &&
      !/^(?:[DG][BTKPN][LI]\d|TR\d|TI\d|TL\d|HT\d|FF\d|SD\d|SI\d|SL\d|QD\d|QI\d|QL\d)/.test(
        candidate,
      ) &&
      /\d/.test(candidate)
    ) {
      validLabeledBatch = candidate
      break
    }
  }

  const hasEmptyBatchLabel =
    /(?:NO\.?\s*(?:BATCH|BETS|LOT)|(?:BATCH|BETS|LOT)\s*NO\.?)\s*[:;#=.*|-]*\s*(?:\r?\n|$|(?:TGL|EXP|DALU[WV]ARSA|K[AE]DALU[WV]ARSA|HET|MFG)\b)/.test(
      normalized,
    )

  const seeStripHint =
    /\b(?:[A-Z]{0,2}IHAT|LIHAT|SEE)\s+(?:STRIP|BLISTER|KEMASAN|BOTOL|TUBE|ETIKET)\b/.test(
      normalized,
    ) || /\b[A-Z]?HAT\s+STRIP\b/.test(normalized)

  // Fallback jika label batch tidak terbaca, tetapi jangan menebak bila label tercetak kosong atau "lihat strip"
  let fallbackBatch = ''
  if (!validLabeledBatch && allowFallbackBatch && !seeStripHint && !hasEmptyBatchLabel) {
    const nonRegLines = normalized
      .split(/\r?\n/)
      .filter((line) => !/\b(?:NO\.?\s*REG|REG\.?\s*NO|REGISTRASI|BPOM|NIE|DOSIS|INDIKASI|BEBAS)\b/.test(line))
      .join('\n')
    const candidates =
      nonRegLines.match(/\b(?=[A-Z0-9-]*[A-Z])(?=[A-Z0-9-]*\d)[A-Z0-9-]{6,16}\b/g) || []
    const filtered = candidates.filter(
      (c) =>
        !/^(?:[DG][BTKPN][LI]\d|TR\d|TI\d|TL\d|HT\d|FF\d|SD\d|SI\d|SL\d|QD\d|QI\d|QL\d|MD\d|ML\d|NA\d|CA\d|20\d{2}|NIE)/.test(
          c,
        ) &&
        !/^\d+(?:MG|ML|MCG|IU|GR|G)$/.test(c) &&
        !/^\d{4}-\d{2}-\d{2}$/.test(c),
    )
    fallbackBatch = filtered[0] || ''
  }

  // 2. Cari tanggal kedaluwarsa dengan berbagai format kemasan obat asli
  const expiryResult = extractExpiryDate(normalized)
  const batchNumber = validLabeledBatch || fallbackBatch
  const matchedMedicine = matchMedicineFromText(rawText, medicines)
  const confidence =
    batchNumber && expiryResult.date
      ? 'Tinggi'
      : batchNumber || expiryResult.date
        ? 'Sedang (Cek Ulang)'
        : 'Perlu Cek Ulang'

  return {
    batchNumber,
    isBatchLabeled: Boolean(validLabeledBatch),
    expiryDate: expiryResult.date,
    isExpiryLabeled: expiryResult.isLabeled,
    matchedMedicine,
    seeStripHint,
    hasEmptyBatchLabel,
    confidence,
  }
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

async function fileToCompressedDataUrl(file, maxDim = 1000) {
  const img = await loadImageElement(file)
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
  const w = Math.max(1, Math.round(img.width * scale))
  const h = Math.max(1, Math.round(img.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(img, 0, 0, w, h)
  return canvas.toDataURL('image/jpeg', 0.82)
}

function applyAdaptiveThreshold(ctx, width, height, radius = 18, offset = 5) {
  const imgData = ctx.getImageData(0, 0, width, height)
  const data = imgData.data
  const gray = new Uint8Array(width * height)
  const integral = new Float64Array((width + 1) * (height + 1))
  const stride = width + 1

  for (let y = 0; y < height; y++) {
    let rowSum = 0
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4
      const lum = Math.round(0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2])
      gray[y * width + x] = lum
      rowSum += lum
      integral[(y + 1) * stride + (x + 1)] = integral[y * stride + (x + 1)] + rowSum
    }
  }

  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - radius)
    const y2 = Math.min(height - 1, y + radius)
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - radius)
      const x2 = Math.min(width - 1, x + radius)
      const area = (x2 - x1 + 1) * (y2 - y1 + 1)
      const sum =
        integral[(y2 + 1) * stride + (x2 + 1)] -
        integral[y1 * stride + (x2 + 1)] -
        integral[(y2 + 1) * stride + x1] +
        integral[y1 * stride + x1]
      const localMean = sum / area
      const val = gray[y * width + x] < localMean - offset ? 0 : 255
      const outIdx = (y * width + x) * 4
      data[outIdx] = val
      data[outIdx + 1] = val
      data[outIdx + 2] = val
    }
  }

  ctx.putImageData(imgData, 0, 0)
}

function dilateDarkPixels(ctx, width, height) {
  const imgData = ctx.getImageData(0, 0, width, height)
  const src = new Uint8ClampedArray(imgData.data)
  const dst = imgData.data

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let minR = 255
      let minG = 255
      let minB = 255
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const i = ((y + dy) * width + (x + dx)) * 4
          if (src[i] < minR) minR = src[i]
          if (src[i + 1] < minG) minG = src[i + 1]
          if (src[i + 2] < minB) minB = src[i + 2]
        }
      }
      const out = (y * width + x) * 4
      dst[out] = minR
      dst[out + 1] = minG
      dst[out + 2] = minB
    }
  }

  ctx.putImageData(imgData, 0, 0)
}

function filterReadableOcrLines(rawText) {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (line.length < 3) return false
      const alnumCount = (line.match(/[A-Za-z0-9]/g) || []).length
      if (alnumCount < 3) return false
      return alnumCount / line.length >= 0.45
    })
    .join('\n')
}

async function preprocessImageForOcr(source, rotationDeg = 0, mode = 'contrast', cropNorm = null) {
  const img = await loadImageElement(source)

  const sx = cropNorm ? Math.max(0, Math.round(cropNorm.x * img.width)) : 0
  const sy = cropNorm ? Math.max(0, Math.round(cropNorm.y * img.height)) : 0
  const sw = cropNorm ? Math.max(20, Math.round(cropNorm.w * img.width)) : img.width
  const sh = cropNorm ? Math.max(20, Math.round(cropNorm.h * img.height)) : img.height

  const scale = Math.min(2.6, Math.max(1, 2200 / Math.max(sw, sh)))
  const w = Math.round(sw * scale)
  const h = Math.round(sh * scale)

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
  ctx.filter =
    mode === 'threshold' || mode === 'dotmatrix'
      ? 'grayscale(100%) contrast(125%) brightness(104%)'
      : 'grayscale(100%) contrast(135%) brightness(104%)'
  ctx.drawImage(img, sx, sy, sw, sh, -w / 2, -h / 2, w, h)
  ctx.restore()

  if (mode === 'dotmatrix') {
    dilateDarkPixels(ctx, canvas.width, canvas.height)
    applyAdaptiveThreshold(ctx, canvas.width, canvas.height, 16, 6)
  } else if (mode === 'threshold') {
    applyAdaptiveThreshold(ctx, canvas.width, canvas.height)
  }

  return canvas.toDataURL('image/png')
}

export function OcrScanPage() {
  const user = useAuthStore((s) => s.user)
  const theme = useMemo(() => getApotekerTheme(user), [user])
  const shouldReduceMotion = useReducedMotion()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const [previewUrl, setPreviewUrl] = useState(null)
  const [ocrSource, setOcrSource] = useState(null)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [highContrast, setHighContrast] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const previewBoxRef = useRef(null)
  const previewImgRef = useRef(null)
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

  const medicines = useMemo(() => masterQuery.data?.medicines || [], [masterQuery.data?.medicines])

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

  function computeVisibleCropNorm() {
    if (zoomLevel <= 1 || !previewBoxRef.current || !previewImgRef.current) return null
    const boxRect = previewBoxRef.current.getBoundingClientRect()
    const imgRect = previewImgRef.current.getBoundingClientRect()
    if (!imgRect.width || !imgRect.height) return null

    const left = Math.max(0, boxRect.left - imgRect.left)
    const top = Math.max(0, boxRect.top - imgRect.top)
    const right = Math.min(imgRect.width, boxRect.right - imgRect.left)
    const bottom = Math.min(imgRect.height, boxRect.bottom - imgRect.top)
    if (right <= left || bottom <= top) return null

    return {
      x: left / imgRect.width,
      y: top / imgRect.height,
      w: (right - left) / imgRect.width,
      h: (bottom - top) / imgRect.height,
    }
  }

  async function runOcrOnImageSource(
    imageSource,
    { preferredAngle = 0, forceThreshold = false, cropNorm = null } = {},
  ) {
    setVerifiedChecked(false)
    setValue('batch_number', '', { shouldValidate: false })
    setValue('expiry_date', '', { shouldValidate: false })
    setOcrStatus({
      running: true,
      progress: 8,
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

      const baseAngles = [0, 90, 270, 180]
      const angles = [
        preferredAngle,
        ...baseAngles.filter((a) => a !== preferredAngle),
      ]
      let bestBatch = ''
      let bestBatchLabeled = false
      let bestExpiry = ''
      let bestExpiryLabeled = false
      let bestMedicine = null
      let seeStripDetected = false
      let emptyBatchDetected = false
      let strongestAngle = preferredAngle
      let bestDisplayText = ''
      let bestTextScore = -1
      const primaryMode = forceThreshold ? 'threshold' : 'contrast'

      const scoreReadableText = (text) => {
        if (!text) return 0
        const words = text.match(/[A-Za-z]{3,}/g) || []
        return words.length * 10 + text.length
      }

      const mergeParsedResult = (parsed) => {
        if (parsed.batchNumber) {
          if (
            !bestBatch ||
            (parsed.isBatchLabeled && !bestBatchLabeled) ||
            (parsed.isBatchLabeled && bestBatchLabeled && parsed.batchNumber.length > bestBatch.length)
          ) {
            bestBatch = parsed.batchNumber
            bestBatchLabeled = parsed.isBatchLabeled
          }
        }
        if (parsed.expiryDate) {
          if (
            !bestExpiry ||
            (parsed.isExpiryLabeled && !bestExpiryLabeled) ||
            (!bestExpiryLabeled && !parsed.isExpiryLabeled && parsed.expiryDate > bestExpiry)
          ) {
            bestExpiry = parsed.expiryDate
            bestExpiryLabeled = parsed.isExpiryLabeled
          }
        }
        if (!bestMedicine && parsed.matchedMedicine) bestMedicine = parsed.matchedMedicine
        if (parsed.seeStripHint) seeStripDetected = true
        if (parsed.hasEmptyBatchLabel) emptyBatchDetected = true
      }

      for (const angle of angles) {
        if (angle === (preferredAngle + 180) % 360 && bestTextScore >= 80) {
          continue
        }
        const processedDataUrl = await preprocessImageForOcr(
          imageSource,
          angle,
          primaryMode,
          cropNorm,
        )
        const {
          data: { text },
        } = await worker.recognize(processedDataUrl)

        const cleaned = filterReadableOcrLines(text)
        const textScore = scoreReadableText(cleaned)
        if (cleaned && textScore > bestTextScore) {
          bestTextScore = textScore
          bestDisplayText = cleaned
          strongestAngle = angle
        }

        const parsed = parseOcrText(text, medicines, {
          allowFallbackBatch: angle === preferredAngle || bestTextScore < 80,
        })
        mergeParsedResult(parsed)

        if (bestBatchLabeled && bestExpiryLabeled) break
      }

      // Pass ke-2: adaptive threshold lokal
      if ((!bestBatchLabeled || !bestExpiryLabeled) && primaryMode !== 'threshold') {
        const thresholdDataUrl = await preprocessImageForOcr(
          imageSource,
          strongestAngle,
          'threshold',
          cropNorm,
        )
        const {
          data: { text: thresholdText },
        } = await worker.recognize(thresholdDataUrl)

        const cleanedThreshold = filterReadableOcrLines(thresholdText)
        const thresholdScore = scoreReadableText(cleanedThreshold)
        if (cleanedThreshold && thresholdScore > bestTextScore) {
          bestTextScore = thresholdScore
          bestDisplayText = cleanedThreshold
        }

        const parsedThreshold = parseOcrText(thresholdText, medicines, {
          allowFallbackBatch: strongestAngle === preferredAngle || bestTextScore < 80,
        })
        mergeParsedResult(parsedThreshold)
      }

      // Pass ke-3: sambungkan titik tinta cetak dot-matrix jika Batch/EXP masih belum berlabel jelas
      if (!bestBatchLabeled || !bestExpiryLabeled) {
        const dotMatrixDataUrl = await preprocessImageForOcr(
          imageSource,
          strongestAngle,
          'dotmatrix',
          cropNorm,
        )
        const {
          data: { text: dotMatrixText },
        } = await worker.recognize(dotMatrixDataUrl)

        const cleanedDot = filterReadableOcrLines(dotMatrixText)
        const dotScore = scoreReadableText(cleanedDot)
        if (cleanedDot && dotScore > bestTextScore) {
          bestTextScore = dotScore
          bestDisplayText = cleanedDot
        }

        const parsedDot = parseOcrText(dotMatrixText, medicines, {
          allowFallbackBatch: strongestAngle === preferredAngle || bestTextScore < 80,
        })
        mergeParsedResult(parsedDot)
      }

      await worker.terminate()

      if (bestMedicine) {
        setValue('medicine_id', String(bestMedicine.id), { shouldValidate: true })
      }
      setValue('batch_number', bestBatch || '', { shouldValidate: Boolean(bestBatch) })
      setValue('expiry_date', bestExpiry || '', { shouldValidate: Boolean(bestExpiry) })

      const finalConfidence =
        bestBatch && bestExpiry
          ? 'Tinggi'
          : bestBatch || bestExpiry
            ? 'Sedang (Cek Ulang)'
            : 'Perlu Cek Ulang'

      setOcrStatus({
        running: false,
        progress: 100,
        rawText: bestDisplayText,
        confidence: finalConfidence,
        error: null,
      })

      if (bestBatch || bestExpiry) {
        toast.success('Ekstraksi teks kemasan selesai. Periksa ulang sebelum menyimpan.')
      } else if (seeStripDetected) {
        toast.warning(
          'Kemasan ini bertuliskan "lihat strip". Silakan foto bagian strip/blister yang mencetak No. Batch & EXP.',
        )
      } else if (emptyBatchDetected) {
        toast.warning(
          bestMedicine
            ? `Obat terdeteksi (${bestMedicine.generic_name}), tetapi kolom No. Batch & Daluwarsa pada foto ini kosong/belum tercetak.`
            : 'Kolom No. Batch & Daluwarsa pada foto kemasan ini tampak kosong atau belum tercetak.',
        )
      } else if (bestMedicine) {
        toast.info(
          `Obat terdeteksi sebagai ${bestMedicine.generic_name}. Nomor Batch & EXP belum terbaca, silakan isi manual atau foto sisi yang mencetak Batch/EXP.`,
        )
      } else {
        toast.warning(
          'Nomor Batch & EXP belum terbaca jelas. Pastikan area Batch/EXP terlihat jelas di foto atau perbesar lalu Pindai Ulang.',
        )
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

  async function processSelectedFile(file) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Berkas harus berupa gambar kemasan obat (JPG, PNG, WEBP).')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Ukuran gambar maksimal 10 MB.')
      return
    }
    setRotation(0)
    setZoomLevel(1)
    setHighContrast(false)
    try {
      setOcrSource(file)
      const dataUrl = await fileToCompressedDataUrl(file)
      setPreviewUrl(dataUrl)
      await runOcrOnImageSource(file)
    } catch {
      toast.error('Gagal membaca berkas gambar. Coba unggah foto lain.')
    }
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    processSelectedFile(file)
  }

  function handleDrop(event) {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer?.files?.[0]
    processSelectedFile(file)
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.015em] text-[#06076A] sm:text-[28px]">
            Pemindaian OCR Kemasan Obat
          </h1>
          <p className="mt-1 text-sm text-[#504B66]">
            Bandingkan foto kemasan asli dengan ekstraksi otomatis sebelum pencatatan ke kartu
            stok
          </p>
        </div>

        <Badge
          variant="outline"
          className={cn(
            'rounded-md border px-3 py-1 font-mono text-xs font-medium',
            theme.pillBg,
            theme.pillBorder,
            theme.pillText,
          )}
        >
          <ShieldCheck className="size-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Gerbang Verifikasi Apoteker</span>
        </Badge>
      </div>

      {/* OCR Verification Split-Card */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Image Capture + Preview + Zoom */}
        <Card className="min-w-0 rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-card lg:col-span-6">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-[#DCE6FA]/70 pb-4">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold',
                  theme.stepCircle,
                )}
              >
                1
              </span>
              <div>
                <CardTitle className="text-base font-semibold text-[#06076A]">
                  Foto Kemasan Obat
                </CardTitle>
                <CardDescription className="text-xs text-[#504B66]">
                  Unggah area cetak nomor batch dan tanggal kedaluwarsa
                </CardDescription>
              </div>
            </div>

            {previewUrl && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={ocrStatus.running}
                  onClick={() =>
                    runOcrOnImageSource(ocrSource || previewUrl, {
                      preferredAngle: rotation,
                      forceThreshold: highContrast,
                      cropNorm: rotation === 0 ? computeVisibleCropNorm() : null,
                    })
                  }
                  className="min-h-[44px] rounded-xl border-[#DCE6FA] px-3.5 text-xs font-semibold text-[#06076A] hover:bg-[#F6F8FC]"
                >
                  <RefreshCw className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Pindai Ulang</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="min-h-[44px] rounded-xl border-[#DCE6FA] px-3.5 text-xs font-semibold text-[#06076A] hover:bg-[#F6F8FC]"
                >
                  <RotateCw className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Putar 90°</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setHighContrast((c) => !c)}
                  aria-pressed={highContrast}
                  className={cn(
                    'min-h-[44px] rounded-xl border-[#DCE6FA] px-3.5 text-xs font-semibold',
                    highContrast
                      ? 'border-[#002CF3] bg-[#002CF3] text-white hover:bg-[#06076A]'
                      : 'text-[#06076A] hover:bg-[#F6F8FC]',
                  )}
                >
                  <span>{highContrast ? 'Kontras: Tinggi' : 'Kontras Tinggi'}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setZoomLevel((z) => (z === 1 ? 1.75 : z === 1.75 ? 2.5 : 1))
                  }
                  aria-pressed={zoomLevel > 1}
                  className="min-h-[44px] rounded-xl border-[#DCE6FA] px-3.5 text-xs font-semibold text-[#06076A] hover:bg-[#F6F8FC]"
                >
                  <ZoomIn className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {zoomLevel === 1 ? 'Zoom 1.75x' : zoomLevel === 1.75 ? 'Zoom 2.5x' : 'Reset 1x'}
                  </span>
                </Button>
              </div>
            )}
          </CardHeader>

          <CardContent className="flex flex-col gap-4 pt-5">
            <div className="flex flex-wrap gap-2.5">
              <label
                className={cn(
                  'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors sm:text-sm',
                  theme.solidBtn,
                )}
              >
                <Upload className="size-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Unggah Foto Kemasan</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              <label
                className={cn(
                  'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#DCE6FA] bg-[#FDFEFE] px-4 py-2 text-xs font-semibold text-[#06076A] transition-colors sm:text-sm',
                  theme.outlineHover,
                )}
              >
                <Camera className={cn('size-4', theme.pillText)} strokeWidth={1.5} aria-hidden="true" />
                <span>Ambil Foto Kamera</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#06076A]">
                <Info className={cn('size-4 shrink-0', theme.pillText)} strokeWidth={1.5} aria-hidden="true" />
                <span>Ketentuan Pemotretan Kemasan Obat</span>
              </div>
              <ul className="mt-2 grid gap-1.5 text-xs leading-relaxed text-[#504B66] sm:grid-cols-2">
                <li className="flex items-start gap-1.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#64748B]" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-[#06076A]">Teks jelas &amp; fokus:</strong>{' '}
                    Pastikan tulisan <em>No. Batch</em> dan <em>EXP/Daluwarsa</em> tajam, tidak blur.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#64748B]" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-[#06076A]">Bebas silau &amp; bayangan:</strong>{' '}
                    Hindari pantulan lampu pada kemasan plastik atau strip foil.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#64748B]" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-[#06076A]">Sejajar &amp; tepat sasaran:</strong>{' '}
                    Foto sisi yang mencetak Batch/EXP (jika dus bertuliskan <em>lihat strip</em>, foto strip-nya).
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#64748B]" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-[#06076A]">Format JPG/PNG/WEBP (maks. 10 MB):</strong>{' '}
                    Gunakan <em>Zoom</em> ke area Batch/EXP lalu klik <em>Pindai Ulang</em> bila perlu.
                  </span>
                </li>
              </ul>
            </div>

            <div
              ref={previewBoxRef}
              onDragOver={(e) => {
                e.preventDefault()
                if (!isDragging) setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'max-h-[460px] min-h-[280px] overflow-auto rounded-xl border p-4 transition-colors',
                isDragging
                  ? 'border-[#002CF3] bg-[#EFF4FF]/60'
                  : 'border-[#DCE6FA] bg-[#F6F8FC]',
              )}
            >
              {previewUrl ? (
                <div
                  className="mx-auto flex items-center justify-center"
                  style={{
                    width: `${zoomLevel * 100}%`,
                    minWidth: '100%',
                  }}
                >
                  <img
                    ref={previewImgRef}
                    src={previewUrl}
                    alt="Pratinjau kemasan obat untuk verifikasi nomor batch dan kedaluwarsa"
                    style={{
                      transform: `rotate(${rotation}deg)`,
                      filter: highContrast ? 'grayscale(100%) contrast(175%) brightness(108%)' : 'none',
                    }}
                    className={cn(
                      'w-full rounded-lg border border-[#DCE6FA] bg-white object-contain transition-[transform,filter] duration-150',
                      zoomLevel === 1 ? 'max-h-[410px]' : '',
                    )}
                  />
                </div>
              ) : (
                <div className="flex h-60 flex-col items-center justify-center gap-2 text-center">
                  <div className="flex size-12 items-center justify-center rounded-xl border border-[#DCE6FA] bg-[#FDFEFE] text-[#64748B]">
                    <Camera className="size-5" strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <p className="font-heading text-sm font-semibold text-[#06076A]">
                    Belum ada foto kemasan obat dipilih
                  </p>
                  <p className="max-w-xs text-xs leading-relaxed text-[#504B66]">
                    Tarik foto ke area ini atau unggah gambar pada bagian nomor batch dan tanggal
                    kedaluwarsa (EXP/ED).
                  </p>
                </div>
              )}
            </div>

            {ocrStatus.running && (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col gap-2 rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] p-4"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#06076A]">
                  <span className="inline-flex items-center gap-2">
                    <Loader2
                      strokeWidth={1.5}
                      className={cn('size-4', theme.pillText, !shouldReduceMotion && 'animate-spin')}
                      aria-hidden="true"
                    />
                    <span>Memproses ekstraksi teks OCR...</span>
                  </span>
                  <span className={cn('font-mono', theme.pillText)}>{ocrStatus.progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#DCE6FA]">
                  <div
                    className={cn('h-full rounded-full transition-[transform,opacity] duration-150', theme.progressFill)}
                    style={{ width: `${ocrStatus.progress}%` }}
                  />
                </div>
              </div>
            )}

            {ocrStatus.error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-status-warning"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span>{ocrStatus.error}</span>
              </div>
            )}

            {ocrStatus.rawText && (
              <div className="rounded-xl border border-[#DCE6FA] bg-[#F6F8FC] p-4">
                <div className={cn('mb-1.5 font-mono text-xs font-medium', theme.pillText)}>
                  Teks mentah terbaca (OCR)
                </div>
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#06076A]">
                  {ocrStatus.rawText}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Side-by-Side Verification Form + Mandatory Gate */}
        <Card className="min-w-0 rounded-2xl border-[#DCE6FA] bg-[#FDFEFE] shadow-card lg:col-span-6">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-[#DCE6FA]/70 pb-4">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold',
                  theme.stepCircle,
                )}
              >
                2
              </span>
              <div>
                <CardTitle className="text-base font-semibold text-[#06076A]">
                  Verifikasi Data Batch
                </CardTitle>
                <CardDescription className="text-xs text-[#504B66]">
                  Cocokkan bacaan mesin dengan label fisik obat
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
                <label htmlFor="ocr-med" className="block text-sm font-medium text-[#06076A]">
                  Jenis Obat
                </label>
                <select
                  id="ocr-med"
                  {...register('medicine_id')}
                  className={cn(
                    'min-h-[44px] w-full rounded-xl border border-[#DCE6FA] bg-[#FDFEFE] px-3 text-sm text-[#06076A]',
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
                placeholder="AMX-2611B"
                inputClassName="rounded-xl border-[#DCE6FA] font-mono"
                error={errors.batch_number?.message}
                {...register('batch_number')}
              />

              <FormField
                id="ocr-expiry"
                type="date"
                label="Tanggal Kedaluwarsa Hasil Ekstraksi"
                inputClassName="rounded-xl border-[#DCE6FA]"
                error={errors.expiry_date?.message}
                {...register('expiry_date')}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="ocr-qty"
                  type="number"
                  label="Jumlah Unit Diterima"
                  inputClassName="rounded-xl border-[#DCE6FA]"
                  error={errors.physical_qty?.message}
                  {...register('physical_qty')}
                />
                <FormField
                  id="ocr-adu"
                  type="number"
                  label="Pemakaian Harian (ADU)"
                  inputClassName="rounded-xl border-[#DCE6FA]"
                  error={errors.average_daily_usage?.message}
                  {...register('average_daily_usage')}
                />
              </div>

              {/* Gerbang Validasi Wajib Apoteker */}
              <div
                className={cn(
                  'rounded-xl border p-4 transition-colors',
                  verifiedChecked
                    ? theme.gateCheckedCard
                    : 'border-[#DCE6FA] bg-[#F6F8FC] text-[#06076A]',
                )}
              >
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
                  <Checkbox.Root
                    id="ocr-confirm-gate"
                    checked={verifiedChecked}
                    onCheckedChange={(val) => setVerifiedChecked(Boolean(val))}
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border border-[#94A3B8] bg-white data-[state=checked]:border-[#002CF3] data-[state=checked]:bg-[#002CF3]"
                  >
                    <Checkbox.Indicator className="text-white">
                      <Check className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
                    </Checkbox.Indicator>
                  </Checkbox.Root>
                  <span className="text-sm font-medium leading-snug text-[#06076A]">
                    Saya telah memverifikasi kesesuaian Nomor Batch dan Tanggal Kedaluwarsa pada
                    form ini dengan foto fisik kemasan.
                  </span>
                </label>
              </div>

              <Button
                type="submit"
                className={cn('min-h-[48px] w-full rounded-xl font-semibold', theme.solidBtn)}
                disabled={!verifiedChecked || saveMutation.isPending}
              >
                {saveMutation.isPending
                  ? 'Menyimpan...'
                  : 'Simpan ke Inventaris (OCR Verified)'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
