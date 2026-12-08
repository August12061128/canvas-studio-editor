import type { LocalizedText, StyleLayout, StylePalette } from '../types'
import { paletteDots } from './color'

export interface AiPalette {
  key: string
  name: LocalizedText
  tokens: StylePalette
}

export const AI_PALETTES: Record<string, AiPalette> = {
  aurora: {
    key: 'aurora',
    name: { 'zh-CN': '极光', 'en-US': 'Aurora' },
    tokens: {
      bg: '#0B1020',
      bg2: '#1E1B4B',
      accent: '#6366F1',
      accent2: '#F472B6',
      fg: '#F8FAFC',
      muted: '#94A3B8',
      panel: '#151A2E',
      dark: true,
    },
  },
  midnight: {
    key: 'midnight',
    name: { 'zh-CN': '午夜', 'en-US': 'Midnight' },
    tokens: {
      bg: '#080B14',
      bg2: '#111827',
      accent: '#38BDF8',
      accent2: '#818CF8',
      fg: '#F8FAFC',
      muted: '#94A3B8',
      panel: '#111827',
      dark: true,
    },
  },
  noir: {
    key: 'noir',
    name: { 'zh-CN': '黑白', 'en-US': 'Noir' },
    tokens: {
      bg: '#0A0A0A',
      bg2: '#1C1C1C',
      accent: '#F5F5F5',
      accent2: '#A3A3A3',
      fg: '#FAFAFA',
      muted: '#A3A3A3',
      panel: '#171717',
      dark: true,
    },
  },
  ocean: {
    key: 'ocean',
    name: { 'zh-CN': '深海', 'en-US': 'Deep ocean' },
    tokens: {
      bg: '#082F49',
      bg2: '#0C4A6E',
      accent: '#38BDF8',
      accent2: '#BAE6FD',
      fg: '#F0F9FF',
      muted: '#7DD3FC',
      panel: '#0C4A6E',
      dark: true,
    },
  },
  mono: {
    key: 'mono',
    name: { 'zh-CN': '极简', 'en-US': 'Minimal' },
    tokens: {
      bg: '#F8FAFC',
      bg2: '#E2E8F0',
      accent: '#0F172A',
      accent2: '#CBD5E1',
      fg: '#0F172A',
      muted: '#64748B',
      panel: '#FFFFFF',
      dark: false,
    },
  },
  forest: {
    key: 'forest',
    name: { 'zh-CN': '森林', 'en-US': 'Forest' },
    tokens: {
      bg: '#052E16',
      bg2: '#064E3B',
      accent: '#4ADE80',
      accent2: '#86EFAC',
      fg: '#F0FDF4',
      muted: '#86EFAC',
      panel: '#0A3D1F',
      dark: true,
    },
  },
  ivory: {
    key: 'ivory',
    name: { 'zh-CN': '暖砂', 'en-US': 'Warm sand' },
    tokens: {
      bg: '#F5F1E8',
      bg2: '#FDE8D7',
      accent: '#E4572E',
      accent2: '#1F2937',
      fg: '#1F2937',
      muted: '#8A8175',
      panel: '#FFFFFF',
      dark: false,
    },
  },
  mint: {
    key: 'mint',
    name: { 'zh-CN': '薄荷', 'en-US': 'Mint' },
    tokens: {
      bg: '#ECFDF5',
      bg2: '#D1FAE5',
      accent: '#0F766E',
      accent2: '#34D399',
      fg: '#064E3B',
      muted: '#6B7280',
      panel: '#FFFFFF',
      dark: false,
    },
  },
  lavender: {
    key: 'lavender',
    name: { 'zh-CN': '薰衣草', 'en-US': 'Lavender' },
    tokens: {
      bg: '#FAF5FF',
      bg2: '#F3E8FF',
      accent: '#7C3AED',
      accent2: '#DDD6FE',
      fg: '#3B0764',
      muted: '#8B5CF6',
      panel: '#FFFFFF',
      dark: false,
    },
  },
  berry: {
    key: 'berry',
    name: { 'zh-CN': '玫瑰', 'en-US': 'Rose' },
    tokens: {
      bg: '#FFF1F2',
      bg2: '#FFE4E6',
      accent: '#F43F5E',
      accent2: '#FECDD3',
      fg: '#4C0519',
      muted: '#9F1239',
      panel: '#FFFFFF',
      dark: false,
    },
  },
  sunset: {
    key: 'sunset',
    name: { 'zh-CN': '落日', 'en-US': 'Sunset' },
    tokens: {
      bg: '#FFF7ED',
      bg2: '#FFEDD5',
      accent: '#EA580C',
      accent2: '#FDBA74',
      fg: '#431407',
      muted: '#9A3412',
      panel: '#FFFFFF',
      dark: false,
    },
  },
}

export const AI_PALETTE_KEYS = Object.keys(AI_PALETTES)

export const DEFAULT_LAYOUT_PALETTE: Record<StyleLayout, string> = {
  app: 'ocean',
  webapp: 'mono',
  poster: 'ivory',
  typography: 'noir',
  social: 'berry',
  card: 'lavender',
  landing: 'mono',
  dashboard: 'ocean',
  mobile: 'mint',
  gradient: 'aurora',
}

export function getPalette(key: string): StylePalette {
  return (AI_PALETTES[key] ?? AI_PALETTES.aurora).tokens
}

export function paletteName(key: string): LocalizedText {
  return (AI_PALETTES[key] ?? AI_PALETTES.aurora).name
}

export function paletteSwatches(palette: StylePalette): string[] {
  return paletteDots(palette)
}
