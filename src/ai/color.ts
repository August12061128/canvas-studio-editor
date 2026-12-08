import type { StylePalette } from '../types'

export interface Rgb {
  r: number
  g: number
  b: number
}

export function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const value = parseInt(full, 16)
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  }
}

export function rgbToHex(rgb: Rgb): string {
  const part = (n: number) =>
    Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')
  return `#${part(rgb.r)}${part(rgb.g)}${part(rgb.b)}`.toUpperCase()
}

export function mix(a: string, b: string, amount: number): string {
  const x = hexToRgb(a)
  const y = hexToRgb(b)
  const t = Math.max(0, Math.min(1, amount))
  return rgbToHex({
    r: x.r + (y.r - x.r) * t,
    g: x.g + (y.g - x.g) * t,
    b: x.b + (y.b - x.b) * t,
  })
}

export function lighten(hex: string, amount: number): string {
  return mix(hex, '#FFFFFF', amount)
}

export function darken(hex: string, amount: number): string {
  return mix(hex, '#000000', amount)
}

export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

export function isDarkColor(hex: string): boolean {
  return luminance(hex) < 0.5
}

export function readableOn(bg: string): string {
  return luminance(bg) > 0.58 ? '#111827' : '#F8FAFC'
}

export function saturation(hex: string): number {
  const { r, g, b } = hexToRgb(hex)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

export function paletteFromAnalysis(
  colors: string[],
  brightness: number,
  saturationLevel: number,
): StylePalette {
  const fallback = '#3D5AFE'
  const dark = brightness < 0.5
  const sorted = colors
    .filter((c) => /^#[0-9A-Fa-f]{6}$/.test(c))
    .slice(0, 5)
  const base = sorted[0] ?? (dark ? '#111827' : '#F5F5F4')
  const vivid = [...sorted].sort((a, b) => saturation(b) - saturation(a))[0]
  const accent = vivid && saturation(vivid) > 0.12 ? vivid : fallback
  const accent2 = sorted.find((c) => c !== accent && saturation(c) > 0.15) ?? mix(accent, dark ? '#FFFFFF' : '#000000', 0.38)
  const bg = dark ? mix(base, '#000000', 0.55) : mix(base, '#FFFFFF', 0.86)
  const fg = dark ? '#F8FAFC' : '#111827'
  return {
    bg,
    bg2: mix(bg, accent, saturationLevel > 0.5 ? 0.2 : 0.1),
    accent,
    accent2,
    fg,
    muted: mix(fg, bg, 0.52),
    panel: dark ? mix(bg, '#FFFFFF', 0.07) : '#FFFFFF',
    dark,
  }
}

export function paletteDots(palette: StylePalette): string[] {
  const list = [palette.accent, palette.accent2, palette.bg2, palette.fg, palette.muted]
  return list.filter((c, i) => list.indexOf(c) === i).slice(0, 5)
}
