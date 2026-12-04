import {
  AlertCircle,
  AlertTriangle,
  ArrowUp,
  Ban,
  CheckCircle2,
  Clock,
  Lock,
  Snowflake,
  Truck,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { STATUS_META } from '@/lib/utils'

const HEALTH_CONFIG = {
  kritis: {
    variant: 'critical',
    Icon: AlertTriangle,
    hint: 'Days of Inventory (DOI) <= 7 hari. Membutuhkan redistribusi segera.',
  },
  waspada: {
    variant: 'warning',
    Icon: AlertCircle,
    hint: 'DOI 8-14 hari atau batch mendekati kedaluwarsa (60-120 hari).',
  },
  aman: {
    variant: 'safe',
    Icon: CheckCircle2,
    hint: 'DOI 15-45 hari dan umur simpan masih aman.',
  },
  surplus: {
    variant: 'surplus',
    Icon: ArrowUp,
    hint: 'DOI > 45 hari atau berpotensi menjadi donor aman lintas-unit.',
  },
}

export function StockStatusBadge({
  status,
  suffix = '',
  withTooltip = true,
  className = '',
}) {
  const meta = STATUS_META[status] || STATUS_META.aman
  const cfg = HEALTH_CONFIG[status] || HEALTH_CONFIG.aman
  const { Icon } = cfg

  const badge = (
    <Badge variant={cfg.variant} className={className}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>
        {meta.label}
        {suffix ? ` (${suffix})` : ''}
      </span>
    </Badge>
  )

  if (!withTooltip) return badge

  return (
    <Tooltip>
      <TooltipTrigger asChild>{badge}</TooltipTrigger>
      <TooltipContent>{cfg.hint}</TooltipContent>
    </Tooltip>
  )
}

const WORKFLOW_META = {
  requested: {
    label: 'Menunggu Donor',
    variant: 'warning',
    Icon: Lock,
  },
  approved: {
    label: 'Siap Dijemput',
    variant: 'surplus',
    Icon: CheckCircle2,
  },
  assigned: {
    label: 'Ditugaskan',
    variant: 'surplus',
    Icon: Clock,
  },
  in_transit: {
    label: 'Dalam Perjalanan',
    variant: 'default',
    Icon: Truck,
  },
  completed: {
    label: 'Selesai',
    variant: 'safe',
    Icon: CheckCircle2,
  },
  delivered: {
    label: 'Terkirim',
    variant: 'safe',
    Icon: CheckCircle2,
  },
  rejected: {
    label: 'Ditolak',
    variant: 'critical',
    Icon: Ban,
  },
  cancelled: {
    label: 'Dibatalkan',
    variant: 'secondary',
    Icon: Ban,
  },
}

export function WorkflowStatusBadge({ status, className = '' }) {
  const meta = WORKFLOW_META[status] || {
    label: status,
    variant: 'secondary',
    Icon: Clock,
  }
  const { Icon } = meta

  return (
    <Badge variant={meta.variant} className={className}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </Badge>
  )
}

export function ColdChainBadge({ className = '' }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="surplus" className={className}>
          <Snowflake className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Cold Chain 2-8C</span>
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        Wajib dikirim menggunakan Cool Box terkalibrasi suhu 2-8 derajat Celcius.
      </TooltipContent>
    </Tooltip>
  )
}

export function NppBlockedBadge({ className = '' }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="critical" className={className}>
          <Ban className="size-3.5 shrink-0" aria-hidden="true" />
          <span>NPP Terlarang Transfer</span>
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        Narkotika/Psikotropika tunduk pada pelaporan SIPNAP dan diblokir dari redistribusi.
      </TooltipContent>
    </Tooltip>
  )
}
