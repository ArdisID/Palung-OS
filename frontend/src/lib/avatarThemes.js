export const AVATAR_THEMES = [
  {
    id: 'ink_lime',
    label: 'Charcoal & Lime',
    bgClass: 'bg-ink text-lime',
    swatchClass: 'bg-ink border-ink',
  },
  {
    id: 'teal',
    label: 'Deep Teal',
    bgClass: 'bg-brand-700 text-white',
    swatchClass: 'bg-brand-700 border-brand-800',
  },
  {
    id: 'lime_ink',
    label: 'Lime Mint',
    bgClass: 'bg-lime text-ink border border-lime-border',
    swatchClass: 'bg-lime border-lime-border',
  },
  {
    id: 'indigo',
    label: 'Indigo Analitik',
    bgClass: 'bg-indigo-700 text-white',
    swatchClass: 'bg-indigo-700 border-indigo-800',
  },
  {
    id: 'emerald',
    label: 'Emerald Aman',
    bgClass: 'bg-emerald-700 text-white',
    swatchClass: 'bg-emerald-700 border-emerald-800',
  },
  {
    id: 'amber',
    label: 'Amber Waspada',
    bgClass: 'bg-amber-700 text-white',
    swatchClass: 'bg-amber-700 border-amber-800',
  },
]

export const QUICK_SWITCH_ROLES = [
  { id: 1, label: 'Admin Dinkes', home: '/dinkes/command-center' },
  { id: 2, label: 'Apoteker (Defisit)', home: '/apoteker/inventaris' },
  { id: 3, label: 'Apoteker (Surplus)', home: '/apoteker/inventaris' },
  { id: 4, label: 'Kurir Logistik', home: '/kurir/tugas' },
]

export function getInitials(name = '') {
  const cleaned = name
    .replace(/^(dr\.|Apt\.)\s*/i, '')
    .replace(/,.*$/, '')
    .trim()
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (!parts.length) return 'U'
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
}

export function getAvatarThemeClasses(themeId) {
  return (
    AVATAR_THEMES.find((t) => t.id === themeId)?.bgClass ||
    AVATAR_THEMES[0].bgClass
  )
}
