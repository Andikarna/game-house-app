/**
 * GameHouse Playful 3D Cartoon / Nusantara Fantasy Design System Tokens
 * Separates design tokens & asset manifests from interactive UI components.
 */

export const GH_COLORS = {
  primary: '#287BFA',
  primaryHover: '#1B6AE6',
  primaryDeep: '#1554BD',
  secondary: '#A855F7',
  secondaryHover: '#9333EA',
  secondaryDeep: '#7E22CE',
  accent: '#FF8A26',
  accentHover: '#F57A11',
  accentDeep: '#D46000',
  success: '#20B981',
  successHover: '#159F6E',
  successDeep: '#0E7C55',
  pink: '#FF6B9A',
  pinkHover: '#F45084',
  pinkDeep: '#CC3265',
  background: '#EAF3FF',
  backgroundSoft: '#F4F8FF',
  surface: '#FFFFFF',
  surfaceMuted: '#F3F7FE',
  border: '#D5E3FA',
  borderStrong: '#B6CEF5',
  text: '#26324A',
  textMuted: '#566582',
  textSubtle: '#7B8AA6',
} as const;

export const GH_RADIUS = {
  sm: 'rounded-xl',
  md: 'rounded-2xl',
  lg: 'rounded-3xl',
  pill: 'rounded-full',
} as const;

export const GH_SHADOWS = {
  card: 'shadow-[0_10px_28px_-6px_rgba(38,50,74,0.10),0_2px_6px_-1px_rgba(40,123,250,0.08)]',
  cardHover: 'hover:shadow-[0_18px_36px_-8px_rgba(40,123,250,0.20),0_6px_12px_-2px_rgba(38,50,74,0.08)]',
  floating: 'shadow-[0_20px_50px_-12px_rgba(38,50,74,0.18)]',
  tactilePrimary: 'shadow-[0_4px_0_0_#1554BD,0_10px_20px_-6px_rgba(40,123,250,0.45)] active:shadow-[0_1px_0_0_#1554BD] active:translate-y-[3px]',
  tactileAccent: 'shadow-[0_4px_0_0_#D46000,0_10px_20px_-6px_rgba(255,138,38,0.45)] active:shadow-[0_1px_0_0_#D46000] active:translate-y-[3px]',
  tactileSecondary: 'shadow-[0_4px_0_0_#7E22CE,0_10px_20px_-6px_rgba(168,85,247,0.40)] active:shadow-[0_1px_0_0_#7E22CE] active:translate-y-[3px]',
  tactileSuccess: 'shadow-[0_4px_0_0_#0E7C55,0_10px_20px_-6px_rgba(32,185,129,0.40)] active:shadow-[0_1px_0_0_#0E7C55] active:translate-y-[3px]',
  tactileSurface: 'shadow-[0_4px_0_0_#C7D8F4,0_8px_18px_-6px_rgba(38,50,74,0.12)] active:shadow-[0_1px_0_0_#C7D8F4] active:translate-y-[3px]',
} as const;

export const GH_DESIGN_ASSETS = {
  backgrounds: {
    lobbyLandscape: '/assets/design/backgrounds/lobby_landscape.webp',
  },
  objects: {
    dice: '/assets/design/objects/dice.webp',
    coins: '/assets/design/objects/coins.webp',
    crown: '/assets/design/objects/crown.webp',
    trophy: '/assets/design/objects/trophy.webp',
    chest: '/assets/design/objects/chest.webp',
    starsConfetti: '/assets/design/objects/stars_confetti.webp',
  },
} as const;

export type GameCategoryTone = 'blue' | 'purple' | 'orange' | 'green' | 'pink';

export const GAME_TONE_STYLES: Record<
  GameCategoryTone,
  {
    badgeBg: string;
    badgeText: string;
    border: string;
    softBg: string;
    iconBg: string;
  }
> = {
  blue: {
    badgeBg: 'bg-[#EAF3FF] border-[#B6CEF5]',
    badgeText: 'text-[#287BFA]',
    border: 'border-[#B6CEF5] hover:border-[#287BFA]',
    softBg: 'bg-[#EAF3FF]',
    iconBg: 'bg-[#287BFA]',
  },
  purple: {
    badgeBg: 'bg-[#F5EDFF] border-[#DFC4FE]',
    badgeText: 'text-[#A855F7]',
    border: 'border-[#DFC4FE] hover:border-[#A855F7]',
    softBg: 'bg-[#F5EDFF]',
    iconBg: 'bg-[#A855F7]',
  },
  orange: {
    badgeBg: 'bg-[#FFF3E6] border-[#FFD3AC]',
    badgeText: 'text-[#FF8A26]',
    border: 'border-[#FFD3AC] hover:border-[#FF8A26]',
    softBg: 'bg-[#FFF3E6]',
    iconBg: 'bg-[#FF8A26]',
  },
  green: {
    badgeBg: 'bg-[#E7F9F2] border-[#A7EBCE]',
    badgeText: 'text-[#20B981]',
    border: 'border-[#A7EBCE] hover:border-[#20B981]',
    softBg: 'bg-[#E7F9F2]',
    iconBg: 'bg-[#20B981]',
  },
  pink: {
    badgeBg: 'bg-[#FFEAF1] border-[#FFC0D4]',
    badgeText: 'text-[#FF6B9A]',
    border: 'border-[#FFC0D4] hover:border-[#FF6B9A]',
    softBg: 'bg-[#FFEAF1]',
    iconBg: 'bg-[#FF6B9A]',
  },
};
