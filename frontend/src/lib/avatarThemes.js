export const AVATAR_THEMES = [
  {
    id: 'civic_blue',
    label: 'Civic Blue',
    bgClass: 'bg-[#002CF3] text-white',
    swatchClass: 'bg-[#002CF3] border-[#002CF3]',
  },
  {
    id: 'deep_indigo',
    label: 'Deep Indigo',
    bgClass: 'bg-[#06076A] text-white',
    swatchClass: 'bg-[#06076A] border-[#06076A]',
  },
  {
    id: 'teal',
    label: 'Deep Teal',
    bgClass: 'bg-[#0F766E] text-white',
    swatchClass: 'bg-[#0F766E] border-[#0F766E]',
  },
  {
    id: 'civic_sky',
    label: 'Civic Sky',
    bgClass: 'bg-[#0284C7] text-white',
    swatchClass: 'bg-[#0284C7] border-[#0284C7]',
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

export function resolveAvatarThemeId(themeId) {
  return AVATAR_THEMES.some((t) => t.id === themeId) ? themeId : 'civic_blue'
}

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
    AVATAR_THEMES.find((t) => t.id === resolveAvatarThemeId(themeId))?.bgClass ||
    AVATAR_THEMES[0].bgClass
  )
}
