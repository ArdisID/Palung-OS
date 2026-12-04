import {
  ArrowLeftRight,
  Camera,
  ClipboardList,
  Database,
  Map,
  Package,
} from 'lucide-react'

export const ROLE_NAVIGATION = {
  admin_dinkes: [
    {
      group: 'IKHTISAR',
      items: [
        {
          to: '/dinkes/command-center',
          label: 'Command Center',
          shortLabel: 'Peta Stok',
          icon: Map,
        },
      ],
    },
    {
      group: 'DATA MASTER',
      items: [
        {
          to: '/dinkes/master-data',
          label: 'Master Obat & Unit',
          shortLabel: 'Master',
          icon: Database,
        },
      ],
    },
    {
      group: 'AUDIT',
      items: [
        {
          to: '/dinkes/audit-logs',
          label: 'Audit Trail',
          shortLabel: 'Audit',
          icon: ClipboardList,
        },
      ],
    },
  ],
  apoteker: [
    {
      group: 'IKHTISAR',
      items: [
        {
          to: '/apoteker/inventaris',
          label: 'Inventaris Batch',
          shortLabel: 'Inventaris',
          icon: Package,
        },
        {
          to: '/apoteker/ocr-scan',
          label: 'Scan OCR Kemasan',
          shortLabel: 'Scan OCR',
          icon: Camera,
        },
      ],
    },
    {
      group: 'DISTRIBUSI',
      items: [
        {
          to: '/apoteker/redistribusi',
          label: 'Redistribusi Obat',
          shortLabel: 'Redistribusi',
          icon: ArrowLeftRight,
        },
      ],
    },
  ],
}

export const ROLE_LABELS = {
  admin_dinkes: 'Admin Dinas Kesehatan',
  apoteker: 'Apoteker Puskesmas',
  kurir: 'Kurir Logistik',
}
