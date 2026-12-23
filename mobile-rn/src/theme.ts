import type { HeroTrait, OmenTier, Rarity } from '../../src/types/game';

export const COLORS = {
  bg: '#0d1117',
  surface: '#141925',
  surfaceAlt: '#1b2232',
  surfaceRaised: '#222b3e',
  border: '#2b354a',
  borderSubtle: '#1f2738',
  text: '#eef2f8',
  textMuted: '#94a3b8',
  textDim: '#64748b',
  amber: '#f59e0b',
  amberLight: '#fcd34d',
  amberBg: 'rgba(245, 158, 11, 0.14)',
  rose: '#f43f5e',
  roseLight: '#fda4af',
  roseBg: 'rgba(244, 63, 94, 0.16)',
  sky: '#38bdf8',
  skyLight: '#7dd3fc',
  skyBg: 'rgba(56, 189, 248, 0.15)',
  emerald: '#10b981',
  emeraldLight: '#6ee7b7',
  emeraldBg: 'rgba(16, 185, 129, 0.15)',
  violet: '#a855f7',
  violetLight: '#d8b4fe',
  violetBg: 'rgba(168, 85, 247, 0.16)',
};

export const RARITY_COLORS: Record<
  Rarity,
  { label: string; text: string; border: string; bg: string }
> = {
  common: {
    label: 'Comum',
    text: '#cbd5e1',
    border: '#475569',
    bg: 'rgba(51, 65, 85, 0.45)',
  },
  uncommon: {
    label: 'Incomum',
    text: '#34d399',
    border: '#10b981',
    bg: 'rgba(6, 78, 59, 0.4)',
  },
  rare: {
    label: 'Raro',
    text: '#38bdf8',
    border: '#0ea5e9',
    bg: 'rgba(12, 74, 110, 0.4)',
  },
  epic: {
    label: 'Épico',
    text: '#c084fc',
    border: '#9333ea',
    bg: 'rgba(88, 28, 135, 0.4)',
  },
  legendary: {
    label: 'Lendário',
    text: '#fbbf24',
    border: '#f59e0b',
    bg: 'rgba(120, 53, 15, 0.45)',
  },
};

export const OMEN_COLORS: Record<OmenTier, string> = {
  cursed: '#fb7185',
  hostile: '#fcd34d',
  balanced: '#cbd5e1',
  blessed: '#34d399',
};

export const TRAIT_COLORS: Record<HeroTrait, string> = {
  valor: '#fcd34d',
  astucia: '#7dd3fc',
  compaixao: '#6ee7b7',
};
