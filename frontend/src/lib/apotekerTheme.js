/**
 * Persona color tokens for the Apoteker workspace (LimeCare 100% light mode).
 * Defisit uses Fresh Lime (#D4FF54); Surplus/Donor (facility_id === 3) uses Crisp Ice Sky (#BAE6FD).
 * Action pills and round arrow icons share Charcoal (#0F172A) with white contrast.
 */
export function getApotekerTheme(user) {
  const isSurplus = user?.id === 3 || user?.facility_id === 3

  if (isSurplus) {
    return {
      isSurplus: true,
      personaLabel: 'Apoteker Surplus',
      primaryHex: '#0284C7',
      primaryDarkHex: '#0F172A',
      secondaryHex: '#38BDF8',
      accentHex: '#BAE6FD',
      softHex: '#E0F2FE',
      borderHex: '#7DD3FC',
      featuredCard: 'border-[#7DD3FC] bg-[#BAE6FD] text-[#0F172A]',
      railActiveCircle: 'border-[#7DD3FC] bg-[#BAE6FD] text-[#0F172A]',
      pillBg: 'bg-[#E0F2FE]',
      pillBorder: 'border-[#7DD3FC]',
      pillText: 'text-[#0F172A]',
      navActivePill: 'border-[#7DD3FC] bg-[#BAE6FD] text-[#0F172A]',
      navActiveIcon: 'text-[#0F172A]',
      solidBtn:
        'border-[#0F172A] bg-[#0F172A] text-white hover:border-slate-800 hover:bg-slate-800 active:bg-slate-950',
      outlineHover:
        'hover:border-slate-300 hover:bg-slate-50 hover:text-[#0F172A]',
      statusCheckBg: 'bg-[#BAE6FD] text-[#0F172A]',
      rowFocus: 'border-l-[#0284C7] bg-sky-50/50',
      rowHover: 'hover:border-l-[#0F172A] hover:bg-slate-50/80',
      progressFill: 'bg-[#0284C7]',
      focusRing: 'focus-visible:ring-[#0F172A]',
      inputFocus: 'focus:border-[#0F172A] focus:bg-white',
    }
  }

  return {
    isSurplus: false,
    personaLabel: 'Apoteker Defisit',
    primaryHex: '#0F172A',
    primaryDarkHex: '#0F172A',
    secondaryHex: '#65A30D',
    accentHex: '#D4FF54',
    softHex: '#F4FFD0',
    borderHex: '#BEEB3E',
    featuredCard: 'border-[#BEEB3E] bg-[#D4FF54] text-[#0F172A]',
    railActiveCircle: 'border-[#BEEB3E] bg-[#D4FF54] text-[#0F172A]',
    pillBg: 'bg-[#F4FFD0]',
    pillBorder: 'border-[#BEEB3E]',
    pillText: 'text-[#0F172A]',
    navActivePill: 'border-[#BEEB3E] bg-[#D4FF54] text-[#0F172A]',
    navActiveIcon: 'text-[#0F172A]',
    solidBtn:
      'border-[#0F172A] bg-[#0F172A] text-white hover:border-slate-800 hover:bg-slate-800 active:bg-slate-950',
    outlineHover:
      'hover:border-slate-300 hover:bg-slate-50 hover:text-[#0F172A]',
    statusCheckBg: 'bg-[#D4FF54] text-[#0F172A]',
    rowFocus: 'border-l-[#0F172A] bg-[#F4FFD0]/40',
    rowHover: 'hover:border-l-[#0F172A] hover:bg-slate-50/80',
    progressFill: 'bg-[#0F172A]',
    focusRing: 'focus-visible:ring-[#0F172A]',
    inputFocus: 'focus:border-[#0F172A] focus:bg-white',
  }
}
