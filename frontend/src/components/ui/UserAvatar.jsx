import { getAvatarThemeClasses, getInitials } from '@/lib/avatarThemes'
import { cn } from '@/lib/utils'

const SIZE_CLASSES = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-xs',
  lg: 'size-12 text-sm',
  xl: 'size-16 text-lg',
}

export function UserAvatar({ user, size = 'md', className = '' }) {
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md
  const themeCls = getAvatarThemeClasses(user?.avatar_theme)
  const displayInitials =
    user?.avatar_initials?.trim().toUpperCase().slice(0, 2) || getInitials(user?.name)

  if (user?.avatar_url) {
    return (
      <img
        src={user.avatar_url}
        alt={`Foto profil ${user?.name || 'pengguna'}`}
        className={cn(
          'shrink-0 rounded-full border border-slate-200/90 bg-white object-cover',
          sizeCls,
          className,
        )}
      />
    )
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-mono font-bold tracking-tight',
        sizeCls,
        themeCls,
        className,
      )}
    >
      {displayInitials}
    </div>
  )
}
