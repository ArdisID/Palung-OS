/**
 * Persona tokens for the Apoteker workspace (100% Light Clinical Editorial).
 * Shared primary actions & nav selections use Civic Royal Blue (#002CF3) to stay
 * unified with Landing, Login, and Admin Dinkes.
 * Defisit vs Surplus/Donor (facility_id === 3) differ calmly via hairline accents,
 * left signature borders, chart series highlights, and subtle persona chips.
 */
export function getApotekerTheme(user) {
  const isSurplus = user?.id === 3 || user?.facility_id === 3

  const sharedChrome = {
    solidBtn:
      'border-[#002CF3] bg-[#002CF3] text-white hover:border-[#06076A] hover:bg-[#06076A] active:bg-[#06076A]',
    navActivePill: 'border-[#002CF3] bg-[#002CF3] shadow-xs',
    navActiveIcon: 'text-white',
    outlineHover:
      'hover:border-[#93C5FD] hover:bg-[#EFF4FF] hover:text-[#002CF3]',
    focusRing: 'focus-visible:ring-[#002CF3]',
    inputFocus:
      'focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15',
  }

  if (isSurplus) {
    return {
      isSurplus: true,
      personaLabel: 'Apoteker Surplus',
      primaryHex: '#0284C7',
      primaryDarkHex: '#06076A',
      secondaryHex: '#0369A1',
      accentHex: '#0284C7',
      softHex: '#F0F9FF',
      borderHex: '#BAE6FD',
      featuredCard:
        'border-[#DCE6FA] border-l-[3px] border-l-[#0284C7] bg-[#FDFEFE] text-[#06076A]',
      stepCircle: 'border-[#BAE6FD] bg-[#F0F9FF] text-[#0369A1]',
      pillBg: 'bg-[#F0F9FF]',
      pillBorder: 'border-[#BAE6FD]',
      pillText: 'text-[#0369A1]',
      statusCheckBg: 'bg-[#E0F2FE] text-[#0369A1]',
      gateCheckedCard:
        'border-[#BAE6FD] border-l-[3px] border-l-[#0284C7] bg-[#F0F9FF] text-[#06076A]',
      rowFocus: 'border-l-[#0284C7] bg-[#F0F9FF]/70',
      rowHover: 'hover:border-l-[#0284C7] hover:bg-[#F6F8FC]',
      progressFill: 'bg-[#0284C7]',
      mobileSubtitleClass: 'text-[#0369A1]',
      ...sharedChrome,
    }
  }

  return {
    isSurplus: false,
    personaLabel: 'Apoteker Defisit',
    primaryHex: '#0F766E',
    primaryDarkHex: '#06076A',
    secondaryHex: '#0D9488',
    accentHex: '#0F766E',
    softHex: '#F0FDFA',
    borderHex: '#99F6E4',
    featuredCard:
      'border-[#DCE6FA] border-l-[3px] border-l-[#0F766E] bg-[#FDFEFE] text-[#06076A]',
    stepCircle: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
    pillBg: 'bg-[#F0FDFA]',
    pillBorder: 'border-[#99F6E4]',
    pillText: 'text-[#0F766E]',
    statusCheckBg: 'bg-[#CCFBF1] text-[#0F766E]',
    gateCheckedCard:
      'border-[#99F6E4] border-l-[3px] border-l-[#0F766E] bg-[#F0FDFA] text-[#06076A]',
    rowFocus: 'border-l-[#0F766E] bg-[#F0FDFA]/70',
    rowHover: 'hover:border-l-[#0F766E] hover:bg-[#F6F8FC]',
    progressFill: 'bg-[#0F766E]',
    mobileSubtitleClass: 'text-[#0F766E]',
    ...sharedChrome,
  }
}
