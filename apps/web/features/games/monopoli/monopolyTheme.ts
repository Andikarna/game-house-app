import { MonopolyColor } from '@gamehouse/shared';

export const MONOPOLY_THEME = {
  bg: {
    midnightNavy: '#101A35',
    royalBlue: '#183B72',
    indigo: '#5146C8',
    softPurple: '#8065D8',
    teal: '#16B8A6',
  },
  board: {
    surface: '#FFF4D6',
    surfaceHighlight: '#FFFDF6',
    surfaceWarm: '#FDE7B0',
    border: '#B77935',
    borderLight: '#E5A95C',
    borderDark: '#7C4D1B',
    center: '#087B58',
    centerDeep: '#06573E',
    highlight: '#20B982',
  },
  panel: {
    surface: '#17243D',
    secondary: '#203250',
    border: '#385276',
    textPrimary: '#F8FAFC',
    textSecondary: '#AFC0D8',
  },
  players: {
    green: {
      hex: '#16B981',
      light: '#6EE7B7',
      dark: '#047857',
      glow: 'rgba(22, 185, 129, 0.55)',
    },
    blue: {
      hex: '#38BDF8',
      light: '#BAE6FD',
      dark: '#0369A1',
      glow: 'rgba(56, 189, 248, 0.55)',
    },
    purple: {
      hex: '#A78BFA',
      light: '#DDD6FE',
      dark: '#6D28D9',
      glow: 'rgba(167, 139, 250, 0.55)',
    },
    red: {
      hex: '#F472B6',
      light: '#FBCFE8',
      dark: '#BE185D',
      glow: 'rgba(244, 114, 182, 0.55)',
    },
    orange: {
      hex: '#FB923C',
      light: '#FED7AA',
      dark: '#C2410C',
      glow: 'rgba(251, 146, 60, 0.55)',
    },
    yellow: {
      hex: '#FBBF24',
      light: '#FDE68A',
      dark: '#B45309',
      glow: 'rgba(251, 191, 36, 0.55)',
    },
  } satisfies Record<MonopolyColor, { hex: string; light: string; dark: string; glow: string }>,
  actions: {
    primary:
      'bg-gradient-to-b from-[#20B982] via-[#16B981] to-[#087B58] hover:from-[#34D399] hover:to-[#0C8C65] text-[#F8FAFC] shadow-[0_6px_18px_rgba(22,185,129,0.38)] border border-[#6EE7B7]/40',
    secondary:
      'bg-gradient-to-b from-[#24529A] via-[#183B72] to-[#132C57] hover:from-[#2E64B8] hover:to-[#183B72] text-[#F8FAFC] shadow-[0_6px_16px_rgba(24,59,114,0.45)] border border-[#385276]',
    purple:
      'bg-gradient-to-b from-[#8065D8] via-[#5146C8] to-[#3B31A6] hover:from-[#957BE8] hover:to-[#5146C8] text-[#F8FAFC] shadow-[0_6px_18px_rgba(81,70,200,0.42)] border border-[#A78BFA]/45',
    warning:
      'bg-gradient-to-b from-[#FBBF24] via-[#F59E0B] to-[#D97706] hover:from-[#FCD34D] hover:to-[#F59E0B] text-[#101A35] shadow-[0_6px_18px_rgba(251,191,36,0.38)] border border-[#FDE68A]/50',
    danger:
      'bg-gradient-to-b from-[#FB7185] via-[#F43F5E] to-[#E11D48] hover:from-[#FDA4AF] hover:to-[#F43F5E] text-[#F8FAFC] shadow-[0_6px_18px_rgba(244,63,94,0.38)] border border-[#FDA4AF]/40',
  },
} as const;

export function getMonopolyPlayerPalette(color: MonopolyColor | string | undefined) {
  return (
    MONOPOLY_THEME.players[(color as MonopolyColor) || 'green'] || MONOPOLY_THEME.players.red
  );
}
