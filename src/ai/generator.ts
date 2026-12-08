import type {
  AiAttachment,
  AiDesign,
  AiDesignPlan,
  Artboard,
  BlueprintSection,
  DesignIntent,
  Element,
  EllipseElement,
  ImageElement,
  Locale,
  PageBlueprint,
  RectElement,
  StyleLayout,
  StylePalette,
  StyleSkill,
  TextElement,
} from '../types'
import {
  createEllipseElement,
  createRectElement,
  createTextElement,
  measureText,
  uid,
} from '../lib/elements'
import { t, type DictKey } from '../i18n/dict'
import {
  luminance,
  mix,
  paletteFromAnalysis,
  readableOn,
  saturation,
} from './color'
import {
  AI_PALETTES,
  DEFAULT_LAYOUT_PALETTE,
  getPalette,
  paletteName,
} from './palettes'

export interface GenerateInput {
  prompt: string
  locale: Locale
  attachments?: AiAttachment[]
  skill?: StyleSkill
  previous?: AiDesign | null
  autoPrompt?: boolean
}

export interface GenerateResult {
  design: AiDesign
  reply: string
  suggestions: string[]
  skill?: StyleSkill
}

interface Copy {
  title: string
  subtitle: string
  label: string
  cta: string
  meta: string
}

interface BuildCtx {
  w: number
  h: number
  p: StylePalette
  copy: Copy
  rng: () => number
  density: number
  titleScale: number
  image?: string
}

type Weight = TextElement['fontWeight']

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n))

const R = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  opts?: {
    radius?: number
    stroke?: string
    strokeWidth?: number
    opacity?: number
    name?: string
  },
): RectElement => {
  const el = createRectElement(x, y, w, h, {
    fill,
    radius: opts?.radius,
    stroke: opts?.stroke,
    strokeWidth: opts?.strokeWidth,
    opacity: opts?.opacity,
  })
  if (opts?.name) el.name = opts.name
  return el
}

const E = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  opts?: { opacity?: number; name?: string; stroke?: string; strokeWidth?: number },
): EllipseElement => {
  const el = createEllipseElement(x, y, w, h, {
    fill,
    opacity: opts?.opacity,
    stroke: opts?.stroke,
    strokeWidth: opts?.strokeWidth,
  })
  if (opts?.name) el.name = opts.name
  return el
}

const T = (
  text: string,
  x: number,
  y: number,
  opts: {
    fontSize: number
    weight?: Weight
    color: string
    align?: TextElement['align']
    lineHeight?: number
    name?: string
    opacity?: number
  },
): TextElement => {
  const el = createTextElement(x, y, text, {
    fontSize: opts.fontSize,
    fontWeight: opts.weight,
    color: opts.color,
    align: opts.align,
    lineHeight: opts.lineHeight,
  })
  if (opts.name) el.name = opts.name
  if (opts.opacity !== undefined) el.opacity = opts.opacity
  return el
}

const IMG = (
  src: string,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 0,
  name = 'Image',
): ImageElement => ({
  id: uid(),
  type: 'image',
  x,
  y,
  w,
  h,
  rotation: 0,
  opacity: 1,
  src,
  radius,
  name,
})

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function wrapText(
  text: string,
  maxWidth: number,
  fontSize: number,
  weight: Weight,
  maxLines: number,
): string {
  const source = text.split('\n')
  const lines: string[] = []
  for (const paragraph of source) {
    if (!paragraph.trim()) {
      lines.push('')
      continue
    }
    const cjk = /[　-鿿]/.test(paragraph)
    const units = cjk
      ? Array.from(paragraph)
      : paragraph.split(/(\s+)/).filter((u) => u.length > 0)
    let line = ''
    for (const unit of units) {
      const candidate = line + unit
      if (line.trim() && measureText(candidate, fontSize, weight, 1).w > maxWidth - 4) {
        lines.push(line.trimEnd())
        line = unit.trimStart()
      } else {
        line = candidate
      }
    }
    if (line.trim()) lines.push(line.trimEnd())
  }
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    const last = kept[maxLines - 1] ?? ''
    kept[maxLines - 1] = last.length > 1 ? `${last.slice(0, Math.max(1, last.length - 1))}…` : '…'
    return kept.join('\n')
  }
  return lines.join('\n')
}

function fitTitle(
  text: string,
  maxWidth: number,
  maxLines: number,
  startSize: number,
  weight: Weight,
): { text: string; size: number } {
  let size = Math.round(startSize)
  const min = Math.max(20, Math.round(startSize * 0.5))
  while (size > min) {
    const wrapped = wrapText(text, maxWidth, size, weight, maxLines)
    if (!wrapped.includes('…')) return { text: wrapped, size }
    size = Math.round(size * 0.93)
  }
  return { text: wrapText(text, maxWidth, min, weight, maxLines), size: min }
}

function button(
  ctx: BuildCtx,
  elements: Element[],
  x: number,
  y: number,
  width: number,
  label: string,
  fill = ctx.p.accent,
  textColor = readableOn(fill),
) {
  const h = clamp(ctx.h * 0.055, 42, 64)
  const fontSize = clamp(h * 0.32, 13, 20)
  elements.push(R(x, y, width, h, fill, { radius: h / 2, name: 'CTA' }))
  const text = T(label, x, y, {
    fontSize,
    weight: 600,
    color: textColor,
    name: 'CTA label',
  })
  text.x = Math.round(x + (width - text.w) / 2)
  text.y = Math.round(y + (h - text.h) / 2)
  elements.push(text)
  return y + h
}

function decor(ctx: BuildCtx, count: number): Element[] {
  const out: Element[] = []
  for (let i = 0; i < count; i += 1) {
    const size = ctx.w * (0.22 + ctx.rng() * 0.34)
    const x = ctx.rng() > 0.5 ? ctx.w - size * (0.55 + ctx.rng() * 0.6) : -size * (0.15 + ctx.rng() * 0.4)
    const y = (ctx.rng() * 0.9 - 0.2) * ctx.h
    out.push(
      E(x, y, size, size, i % 2 === 0 ? ctx.p.accent : ctx.p.accent2, {
        opacity: ctx.p.dark ? 0.26 : 0.16,
        name: 'Deco',
      }),
    )
  }
  return out
}

function metaRow(ctx: BuildCtx, elements: Element[], y: number, left: string, right?: string) {
  elements.push(
    R(ctx.w * 0.065, y, ctx.w * 0.87, Math.max(1, ctx.h * 0.002), ctx.p.fg, {
      radius: 1,
      opacity: 0.2,
      name: 'Meta rule',
    }),
  )
  elements.push(
    T(left, ctx.w * 0.065, y + ctx.h * 0.025, {
      fontSize: clamp(ctx.h * 0.016, 11, 16),
      weight: 600,
      color: ctx.p.fg,
      name: 'Meta',
      opacity: 0.8,
    }),
  )
  if (right) {
    const el = T(right, 0, y + ctx.h * 0.025, {
      fontSize: clamp(ctx.h * 0.016, 11, 16),
      weight: 600,
      color: ctx.p.fg,
      name: 'Meta',
      opacity: 0.8,
    })
    el.x = Math.round(ctx.w * 0.935 - el.w)
    elements.push(el)
  }
}

function buildPoster(ctx: BuildCtxFull): Element[] {
  const { w, h, p, copy } = ctx
  const els: Element[] = [
    R(0, 0, w, h, p.bg, { radius: 0, name: 'Background' }),
    E(w * 0.5, -h * 0.12, w * 0.7, w * 0.7, p.accent, { opacity: 0.9, name: 'Accent disc' }),
    E(w * 0.62, h * 0.42, w * 0.3, w * 0.3, p.bg, { opacity: 0.6, name: 'Disc cutout' }),
    ...decor(ctx, 2),
  ]
  els.push(
    T(copy.label, w * 0.068, h * 0.07, {
      fontSize: clamp(h * 0.017, 11, 18),
      weight: 600,
      color: p.muted,
      name: 'Label',
    }),
  )
  const maxW = ctx.image ? w * 0.48 : w * 0.66
  const fit = fitTitle(copy.title, maxW, 3, Math.min(h * 0.14, w * 0.16) * ctx.titleScale, 700)
  const title = T(fit.text, w * 0.062, h * 0.2, {
    fontSize: fit.size,
    weight: 700,
    color: p.fg,
    lineHeight: 1.02,
    name: 'Title',
  })
  els.push(title)
  const subSize = clamp(h * 0.026, 17, 30)
  const sub = T(wrapText(copy.subtitle, maxW, subSize, 400, 2), w * 0.066, title.y + title.h + h * 0.035, {
    fontSize: subSize,
    weight: 400,
    color: p.muted,
    lineHeight: 1.5,
    name: 'Subtitle',
  })
  els.push(sub)
  if (ctx.image) {
    els.push(
      R(w * 0.54, h * 0.5, w * 0.34, h * 0.32, p.panel, { radius: 26, name: 'Image frame' }),
      IMG(ctx.image, w * 0.54, h * 0.5, w * 0.34, h * 0.32, 26),
    )
  }
  metaRow(ctx, els, h * 0.9, copy.meta, '2026')
  return els
}

function buildTypography(ctx: BuildCtxFull): Element[] {
  const { w, h, p, copy } = ctx
  const els: Element[] = [
    R(0, 0, w, h, p.bg, { radius: 0, name: 'Background' }),
    E(w * 0.5, h * 0.12, w * 0.5, w * 0.5, p.accent, { opacity: 0.12, name: 'Deco' }),
  ]
  if (ctx.image) {
    els.push(IMG(ctx.image, w * 0.72, h * 0.14, w * 0.2, h * 0.36, 20, 'Image'))
  }
  els.push(
    T('Aa', w * 0.055, h * 0.11, {
      fontSize: Math.round(Math.min(w * 0.34, h * 0.3)),
      weight: 700,
      color: p.fg,
      lineHeight: 1,
      name: 'Display',
    }),
    T(copy.label, w * 0.066, h * 0.085, {
      fontSize: clamp(h * 0.016, 11, 17),
      weight: 600,
      color: p.muted,
      name: 'Label',
    }),
    R(w * 0.066, h * 0.49, w * 0.868, Math.max(1, h * 0.002), p.fg, {
      radius: 1,
      opacity: 0.25,
      name: 'Meta rule',
    }),
  )
  const fit = fitTitle(copy.title, ctx.image ? w * 0.58 : w * 0.75, 2, h * 0.052 * ctx.titleScale, 600)
  const title = T(fit.text, w * 0.066, h * 0.54, {
    fontSize: fit.size,
    color: p.fg,
    weight: 600,
    lineHeight: 1.12,
    name: 'Title',
  })
  els.push(title)
  els.push(
    T(wrapText(copy.subtitle, w * 0.6, clamp(h * 0.018, 14, 22), 400, 2), w * 0.066, title.y + title.h + h * 0.035, {
      fontSize: clamp(h * 0.018, 14, 22),
      weight: 400,
      color: p.muted,
      lineHeight: 1.5,
      name: 'Subtitle',
    }),
    R(w * 0.066, h * 0.81, w * 0.24, Math.max(3, h * 0.006), p.accent, {
      radius: 3,
      name: 'Accent rule',
    }),
    T(copy.meta, w * 0.066, h * 0.88, {
      fontSize: clamp(h * 0.016, 11, 16),
      weight: 500,
      color: p.muted,
      name: 'Meta',
    }),
  )
  return els
}

function buildSocial(ctx: BuildCtxFull): Element[] {
  const { w, h, p, copy } = ctx
  const cardX = w * 0.08
  const cardY = h * 0.06
  const cardW = w * 0.84
  const els: Element[] = [
    R(0, 0, w, h, p.bg, { radius: 0, name: 'Background' }),
    ...decor(ctx, 2),
    R(cardX, cardY, cardW, h * 0.88, p.panel, { radius: 30, name: 'Panel' }),
    E(cardX + w * 0.04, cardY + h * 0.05, w * 0.07, w * 0.07, p.accent, {
      opacity: 0.95,
      name: 'Avatar',
    }),
    T(copy.label, cardX + w * 0.12, cardY + h * 0.055, {
      fontSize: clamp(h * 0.024, 15, 24),
      weight: 600,
      color: p.fg,
      name: 'Label',
    }),
    T(copy.meta, cardX + w * 0.12, cardY + h * 0.09, {
      fontSize: clamp(h * 0.014, 10, 15),
      weight: 400,
      color: p.muted,
      name: 'Meta',
    }),
  ]
  const mediaX = cardX + w * 0.04
  const mediaY = cardY + h * 0.14
  const mediaW = cardW - w * 0.08
  const mediaH = h * 0.4
  if (ctx.image) {
    els.push(IMG(ctx.image, mediaX, mediaY, mediaW, mediaH, 22))
  } else {
    els.push(
      R(mediaX, mediaY, mediaW, mediaH, p.bg2, { radius: 22, name: 'Media' }),
      E(mediaX + mediaW * 0.14, mediaY + mediaH * 0.24, mediaH * 0.58, mediaH * 0.58, p.accent, {
        opacity: 0.86,
        name: 'Media disc',
      }),
    )
    for (let i = 0; i < 3; i += 1) {
      els.push(
        R(
          mediaX + mediaW * 0.58,
          mediaY + mediaH * 0.34 + i * mediaH * 0.13,
          mediaW * (0.28 - i * 0.05),
          Math.max(8, mediaH * 0.035),
          p.fg,
          { radius: 8, opacity: 0.7 - i * 0.18, name: 'Media bar' },
        ),
      )
    }
  }
  const fit = fitTitle(copy.title, cardW - w * 0.08, 2, h * 0.036 * ctx.titleScale, 600)
  els.push(
    T(fit.text, mediaX, mediaY + mediaH + h * 0.035, {
      fontSize: fit.size,
      weight: 600,
      color: p.fg,
      lineHeight: 1.25,
      name: 'Title',
    }),
  )
  els.push(
    E(mediaX + w * 0.01, h * 0.84, w * 0.028, w * 0.028, p.accent, { opacity: 0.85, name: 'Like dot' }),
    E(mediaX + w * 0.05, h * 0.84, w * 0.028, w * 0.028, p.accent2, { opacity: 0.85, name: 'Like dot' }),
    T(copy.cta || copy.subtitle, mediaX + w * 0.09, h * 0.84, {
      fontSize: clamp(h * 0.016, 11, 16),
      color: p.muted,
      name: 'Subtitle',
    }),
  )
  return els
}

function buildCard(ctx: BuildCtxFull): Element[] {
  const { w, h, p, copy } = ctx
  const els: Element[] = [
    R(0, 0, w, h, p.bg, { radius: 0, name: 'Background' }),
    E(-w * 0.1, -h * 0.1, w * 0.5, w * 0.5, p.accent, { opacity: 0.16, name: 'Deco' }),
    E(w * 0.62, h * 0.62, w * 0.55, w * 0.55, p.accent2, { opacity: 0.22, name: 'Deco' }),
    R(w * 0.1, h * 0.12, w * 0.8, h * 0.76, p.panel, { radius: 34, name: 'Panel' }),
  ]
  const avatarSize = w * 0.1
  if (ctx.image) {
    els.push(IMG(ctx.image, w * 0.18, h * 0.19, avatarSize, avatarSize, 999, 'Avatar'))
  } else {
    els.push(E(w * 0.18, h * 0.19, avatarSize, avatarSize, p.accent, { opacity: 0.95, name: 'Avatar' }))
  }
  els.push(
    T(copy.label, w * 0.32, h * 0.19, {
      fontSize: clamp(h * 0.021, 16, 24),
      weight: 600,
      color: p.fg,
      name: 'Label',
    }),
    T(copy.meta, w * 0.32, h * 0.235, {
      fontSize: clamp(h * 0.015, 11, 16),
      weight: 400,
      color: p.muted,
      name: 'Meta',
    }),
  )
  const quote = ctx.localeQuote
  const fit = fitTitle(`${quote[0]}${copy.title}${quote[1]}`, w * 0.64, 4, h * 0.06 * ctx.titleScale, 600)
  const title = T(fit.text, w * 0.18, h * 0.36, {
    fontSize: fit.size,
    weight: 600,
    color: p.fg,
    lineHeight: 1.16,
    name: 'Title',
  })
  els.push(title)
  els.push(
    T(wrapText(copy.subtitle, w * 0.64, clamp(h * 0.018, 14, 22), 400, 2), w * 0.18, h * 0.68, {
      fontSize: clamp(h * 0.018, 14, 22),
      weight: 400,
      color: p.muted,
      lineHeight: 1.5,
      name: 'Subtitle',
    }),
    R(w * 0.18, h * 0.77, w * 0.05, Math.max(3, h * 0.005), p.accent, {
      radius: 3,
      name: 'Accent rule',
    }),
    T(copy.meta, w * 0.18, h * 0.81, {
      fontSize: clamp(h * 0.015, 11, 16),
      weight: 500,
      color: p.muted,
      name: 'Meta',
    }),
  )
  return els
}

function buildLanding(ctx: BuildCtxFull): Element[] {
  const { w, h, p, copy } = ctx
  const wide = w / h > 1.02
  const px = w * 0.06
  const py = h * 0.07
  const pw = w * 0.88
  const ph = h * 0.86
  const els: Element[] = [
    R(0, 0, w, h, p.bg, { radius: 0, name: 'Background' }),
    R(px, py, pw, ph, p.panel, { radius: 24, name: 'Panel' }),
    R(px, py, pw, h * 0.07, p.bg, { radius: 24, name: 'Browser bar' }),
    E(px + w * 0.018, py + h * 0.033, w * 0.008, w * 0.008, p.accent, { name: 'Browser dot' }),
    E(px + w * 0.034, py + h * 0.033, w * 0.008, w * 0.008, p.accent2, { name: 'Browser dot' }),
    E(px + w * 0.05, py + h * 0.033, w * 0.008, w * 0.008, p.muted, { opacity: 0.5, name: 'Browser dot' }),
    ...decor(ctx, 1),
  ]
  const textX = wide ? w * 0.115 : w * 0.1
  const textW = wide ? w * 0.4 : w * 0.8
  els.push(
    T(copy.label, textX, py + h * 0.13, {
      fontSize: clamp(h * 0.017, 12, 18),
      weight: 600,
      color: p.fg,
      name: 'Label',
    }),
  )
  const titleY = py + h * 0.22
  const fit = fitTitle(
    copy.title,
    textW,
    wide ? 3 : 2,
    (wide ? h * 0.095 : h * 0.075) * ctx.titleScale,
    700,
  )
  const title = T(fit.text, textX, titleY, {
    fontSize: fit.size,
    weight: 700,
    color: p.fg,
    lineHeight: 1.05,
    name: 'Title',
  })
  els.push(title)
  const subSize = clamp(h * 0.021, 14, 24)
  const sub = T(wrapText(copy.subtitle, textW, subSize, 400, 2), textX, title.y + title.h + h * 0.03, {
    fontSize: subSize,
    weight: 400,
    color: p.muted,
    lineHeight: 1.5,
    name: 'Subtitle',
  })
  els.push(sub)
  const ctaW = Math.max(150, w * 0.15)
  const ctaY = sub.y + sub.h + h * 0.05
  const afterCta = button(ctx, els, textX, ctaY, ctaW, copy.cta)
  els.push(
    T(copy.meta, textX + ctaW + w * 0.035, ctaY + (afterCta - ctaY) / 2 - h * 0.012, {
      fontSize: clamp(h * 0.017, 12, 18),
      weight: 500,
      color: p.fg,
      name: 'Meta',
    }),
  )
  if (wide) {
    const hx = w * 0.56
    const hy = py + h * 0.16
    const hw = w * 0.31
    const hh = h * 0.52
    if (ctx.image) {
      els.push(IMG(ctx.image, hx, hy, hw, hh, 20))
    } else {
      els.push(
        R(hx, hy, hw, hh, p.bg2, { radius: 20, name: 'Hero' }),
        E(hx + hw * 0.26, hy + hh * 0.18, hh * 0.36, hh * 0.36, p.accent, {
          opacity: 0.9,
          name: 'Hero disc',
        }),
      )
      for (let i = 0; i < 3; i += 1) {
        els.push(
          R(hx + hw * 0.14, hy + hh * 0.62 + i * hh * 0.09, hw * (0.5 - i * 0.09), hh * 0.035, p.fg, {
            radius: 6,
            opacity: 0.65 - i * 0.17,
            name: 'Hero bar',
          }),
        )
      }
    }
    els.push(
      T(copy.meta, textX, py + ph - h * 0.06, {
        fontSize: clamp(h * 0.016, 11, 16),
        weight: 500,
        color: p.muted,
        name: 'Meta',
      }),
    )
  } else {
    const hx = w * 0.1
    const hy = afterCta + h * 0.05
    const hw = w * 0.8
    const hh = Math.min(h * 0.24, py + ph - hy - h * 0.04)
    if (ctx.image) {
      els.push(IMG(ctx.image, hx, hy, hw, hh, 20))
    } else {
      els.push(
        R(hx, hy, hw, hh, p.bg2, { radius: 20, name: 'Hero' }),
        E(hx + hw * 0.12, hy + hh * 0.2, hh * 0.5, hh * 0.5, p.accent, { opacity: 0.9, name: 'Hero disc' }),
      )
      for (let i = 0; i < 3; i += 1) {
        els.push(
          R(hx + hw * 0.52, hy + hh * 0.32 + i * hh * 0.15, hw * (0.32 - i * 0.06), hh * 0.045, p.fg, {
            radius: 6,
            opacity: 0.65 - i * 0.17,
            name: 'Hero bar',
          }),
        )
      }
    }
  }
  return els
}

function buildDashboard(ctx: BuildCtxFull): Element[] {
  const { w, h, p, copy } = ctx
  const wide = w / h > 1.02
  const sx = w * 0.05
  const sy = h * 0.07
  const sw = w * 0.9
  const sh = h * 0.86
  const els: Element[] = [
    R(0, 0, w, h, p.bg, { radius: 0, name: 'Background' }),
    R(sx, sy, sw, sh, p.panel, { radius: 22, name: 'Panel' }),
  ]
  const sideW = wide ? sw * 0.17 : 0
  if (wide) {
    els.push(R(sx, sy, sideW, sh, p.fg, { radius: 22, name: 'Sidebar' }))
    const sideText = readableOn(p.fg)
    els.push(
      R(sx + sideW * 0.16, sy + sh * 0.07, sideW * 0.45, sh * 0.035, p.accent, {
        radius: 8,
        name: 'Logo',
      }),
    )
    for (let i = 0; i < 4; i += 1) {
      els.push(
        T(ctx.navLabels[i] ?? '', sx + sideW * 0.16, sy + sh * (0.22 + i * 0.075), {
          fontSize: clamp(h * 0.018, 11, 17),
          weight: i === 0 ? 600 : 500,
          color: sideText,
          name: 'Nav item',
          opacity: i === 0 ? 1 : 0.62,
        }),
      )
    }
  }
  const mainX = wide ? sx + sideW + w * 0.035 : sx + w * 0.035
  const mainW = wide ? sw - sideW - w * 0.07 : sw - w * 0.07
  els.push(
    (() => {
      const fit = fitTitle(copy.title, mainW * 0.72, 1, clamp(h * 0.04 * ctx.titleScale, 22, 38), 700)
      return T(fit.text, mainX, sy + sh * 0.07, {
        fontSize: fit.size,
        weight: 700,
        color: p.fg,
        name: 'Title',
      })
    })(),
    T(copy.subtitle, mainX, sy + sh * 0.135, {
      fontSize: clamp(h * 0.018, 11, 17),
      weight: 400,
      color: p.muted,
      name: 'Subtitle',
    }),
    T(ctx.growth ?? '↗ 24%', 0, sy + sh * 0.075, {
      fontSize: clamp(h * 0.032, 18, 32),
      weight: 700,
      color: p.accent,
      name: 'Growth',
    }),
  )
  const growth = els[els.length - 1]
  growth.x = Math.round(mainX + mainW - growth.w)
  const statY = sy + sh * 0.18
  const statW = wide ? (mainW - w * 0.02) / 2 : mainW
  const statH = sh * 0.17
  const stats = [
    { label: ctx.statLabels[0], value: ctx.statValues[0] },
    { label: ctx.statLabels[1], value: ctx.statValues[1] },
  ]
  stats.forEach((stat, i) => {
    const x = mainX + i * (statW + w * 0.02)
    if (!wide && i > 0) return
    els.push(
      R(x, statY, statW, statH, p.bg2, { radius: 14, opacity: p.dark ? 0.35 : 0.55, name: 'Stat card' }),
      T(stat.label, x + statW * 0.06, statY + statH * 0.18, {
        fontSize: clamp(h * 0.014, 9, 13),
        weight: 600,
        color: p.muted,
        name: 'Stat label',
      }),
      T(stat.value, x + statW * 0.06, statY + statH * 0.42, {
        fontSize: clamp(h * 0.03, 18, 30),
        weight: 700,
        color: p.fg,
        name: 'Stat value',
      }),
    )
  })
  if (!wide) {
    const y = statY + statH + h * 0.02
    els.push(
      R(mainX, y, statW, statH, p.bg2, { radius: 14, opacity: 0.4, name: 'Stat card' }),
      T(stats[1].label, mainX + statW * 0.06, y + statH * 0.18, {
        fontSize: clamp(h * 0.014, 9, 13),
        weight: 600,
        color: p.muted,
        name: 'Stat label',
      }),
      T(stats[1].value, mainX + statW * 0.06, y + statH * 0.42, {
        fontSize: clamp(h * 0.03, 18, 30),
        weight: 700,
        color: p.fg,
        name: 'Stat value',
      }),
    )
  }
  const chartY = wide ? sy + sh * 0.42 : sy + sh * 0.58
  const chartH = wide ? sh * 0.44 : sh * 0.3
  els.push(
    R(mainX, chartY, mainW, chartH, p.bg2, { radius: 16, opacity: p.dark ? 0.28 : 0.42, name: 'Chart panel' }),
    T(ctx.chartLabel, mainX + mainW * 0.03, chartY + chartH * 0.1, {
      fontSize: clamp(h * 0.019, 12, 18),
      weight: 600,
      color: p.fg,
      name: 'Chart label',
    }),
  )
  const barCount = 10
  const baseY = chartY + chartH * 0.82
  const barGap = (mainW * 0.9) / barCount
  const barMax = chartH * 0.52
  for (let i = 0; i < barCount; i += 1) {
    const bh = barMax * (0.28 + ctx.rng() * 0.72)
    els.push(
      R(
        mainX + mainW * 0.05 + i * barGap,
        baseY - bh,
        Math.max(6, barGap * 0.52),
        bh,
        i % 2 === 0 ? p.accent : p.accent2,
        { radius: 5, opacity: i % 2 === 0 ? 1 : 0.85, name: 'Bar' },
      ),
    )
  }
  return els
}

function buildMobile(ctx: BuildCtxFull): Element[] {
  const { w, h, p, copy } = ctx
  const wide = w / h > 1.02
  const phoneH = h * (wide ? 0.76 : 0.62)
  const phoneW = phoneH / 1.95
  const phoneX = wide ? w * 0.58 : (w - phoneW) / 2
  const phoneY = wide ? (h - phoneH) / 2 : h * 0.3
  const els: Element[] = [R(0, 0, w, h, p.bg, { radius: 0, name: 'Background' }), ...decor(ctx, 2)]
  if (wide) {
    const fit = fitTitle(copy.title, w * 0.4, 3, h * 0.1 * ctx.titleScale, 700)
    const title = T(fit.text, w * 0.065, h * 0.24, {
      fontSize: fit.size,
      weight: 700,
      color: p.fg,
      lineHeight: 1.06,
      name: 'Title',
    })
    els.push(
      T(copy.label, w * 0.068, h * 0.16, {
        fontSize: clamp(h * 0.018, 11, 18),
        weight: 600,
        color: p.muted,
        name: 'Label',
      }),
      title,
      T(wrapText(copy.subtitle, w * 0.36, clamp(h * 0.024, 14, 24), 400, 2), w * 0.068, title.y + title.h + h * 0.04, {
        fontSize: clamp(h * 0.024, 14, 24),
        weight: 400,
        color: p.muted,
        lineHeight: 1.5,
        name: 'Subtitle',
      }),
    )
  } else {
    els.push(
      T(copy.label, w * 0.08, h * 0.08, {
        fontSize: clamp(h * 0.018, 11, 17),
        weight: 600,
        color: p.muted,
        name: 'Label',
      }),
      T(wrapText(copy.title, w * 0.84, h * 0.045 * ctx.titleScale, 700, 2), w * 0.08, h * 0.12, {
        fontSize: h * 0.045 * ctx.titleScale,
        weight: 700,
        color: p.fg,
        lineHeight: 1.12,
        name: 'Title',
      }),
    )
  }
  const frame = R(phoneX, phoneY, phoneW, phoneH, p.fg, { radius: phoneW * 0.14, name: 'Phone frame' })
  els.push(frame)
  const screenPad = phoneW * 0.045
  const screenX = phoneX + screenPad
  const screenY = phoneY + screenPad
  const screenW = phoneW - screenPad * 2
  const screenH = phoneH - screenPad * 2
  els.push(R(screenX, screenY, screenW, screenH, p.panel, { radius: phoneW * 0.1, name: 'Phone screen' }))
  els.push(
    R(phoneX + phoneW * 0.36, phoneY + phoneW * 0.045, phoneW * 0.28, phoneW * 0.028, p.fg, {
      radius: phoneW * 0.02,
      opacity: 0.9,
      name: 'Notch',
    }),
  )
  const innerX = screenX + screenW * 0.09
  const innerW = screenW * 0.82
  els.push(
    T('9:41', innerX, screenY + screenH * 0.045, {
      fontSize: phoneW * 0.028,
      weight: 600,
      color: p.muted,
      name: 'Meta',
    }),
    T(ctx.mobileGreeting, innerX, screenY + screenH * 0.12, {
      fontSize: phoneW * 0.032,
      weight: 500,
      color: p.muted,
      name: 'Label',
    }),
    T(ctx.mobileHeading, innerX, screenY + screenH * 0.155, {
      fontSize: phoneW * 0.07 * ctx.titleScale,
      weight: 700,
      color: p.fg,
      name: 'Title',
    }),
    T(ctx.mobileDate, innerX, screenY + screenH * 0.215, {
      fontSize: phoneW * 0.026,
      weight: 400,
      color: p.muted,
      name: 'Subtitle',
    }),
  )
  if (ctx.image) {
    els.push(
      IMG(ctx.image, innerX, screenY + screenH * 0.28, innerW, screenH * 0.18, phoneW * 0.05, 'Hero image'),
    )
  }
  const cardStart = screenY + screenH * (ctx.image ? 0.49 : 0.3)
  const cardH = screenH * 0.12
  ctx.tasks.forEach((task, i) => {
    const y = cardStart + i * (cardH + screenH * 0.025)
    els.push(
      R(innerX, y, innerW, cardH, p.bg2, { radius: phoneW * 0.045, opacity: p.dark ? 0.4 : 0.65, name: 'Task card' }),
      E(innerX + innerW * 0.08, y + cardH * 0.28, cardH * 0.44, cardH * 0.44, i === 0 ? p.accent : p.accent2, {
        opacity: 0.9,
        name: 'Task dot',
      }),
      T(task.title, innerX + innerW * 0.2, y + cardH * 0.22, {
        fontSize: phoneW * 0.032,
        weight: 600,
        color: p.fg,
        name: 'Task title',
      }),
      T(task.meta, innerX + innerW * 0.2, y + cardH * 0.58, {
        fontSize: phoneW * 0.024,
        weight: 400,
        color: p.muted,
        name: 'Task meta',
      }),
    )
  })
  const buttonY = Math.min(screenY + screenH * 0.82, cardStart + cardH * 2 + screenH * 0.08)
  button(ctx, els, innerX, buttonY, innerW, copy.cta)
  els.push(
    R(phoneX + phoneW * 0.36, phoneY + phoneH - screenPad - phoneW * 0.035, phoneW * 0.28, phoneW * 0.012, p.fg, {
      radius: phoneW * 0.01,
      opacity: 0.8,
      name: 'Home indicator',
    }),
  )
  return els
}

function buildGradient(ctx: BuildCtxFull): Element[] {
  const { w, h, p, copy } = ctx
  const wide = w / h > 1.25
  const els: Element[] = [
    R(0, 0, w, h, p.bg, { radius: 0, name: 'Background' }),
    E(-w * 0.08, -h * 0.3, w * 0.6, w * 0.6, p.accent, { opacity: 0.5, name: 'Deco' }),
    E(w * 0.55, h * 0.1, w * 0.55, w * 0.55, p.accent2, { opacity: 0.32, name: 'Deco' }),
    E(w * 0.72, -h * 0.18, w * 0.3, w * 0.3, p.fg, { opacity: 0.1, name: 'Deco' }),
  ]
  const px = w * (wide ? 0.08 : 0.07)
  const py = h * (wide ? 0.16 : 0.12)
  const pw = w * (wide ? 0.5 : 0.86)
  const ph = h * (wide ? 0.64 : 0.46)
  els.push(R(px, py, pw, ph, p.panel, { radius: 28, opacity: 0.5, name: 'Glass panel' }))
  els.push(
    T(copy.label, px + pw * 0.08, py + ph * 0.12, {
      fontSize: clamp(h * 0.018, 11, 17),
      weight: 600,
      color: p.muted,
      name: 'Label',
    }),
  )
  const fit = fitTitle(
    copy.title,
    pw * 0.8,
    wide ? 3 : 2,
    h * (wide ? 0.07 : 0.062) * ctx.titleScale,
    700,
  )
  const title = T(fit.text, px + pw * 0.08, py + ph * 0.24, {
    fontSize: fit.size,
    weight: 700,
    color: p.fg,
    lineHeight: 1.05,
    name: 'Title',
  })
  els.push(title)
  const sub = T(
    wrapText(copy.subtitle, pw * 0.8, clamp(h * 0.021, 13, 22), 400, 2),
    px + pw * 0.08,
    title.y + title.h + h * 0.03,
    {
      fontSize: clamp(h * 0.021, 13, 22),
      weight: 400,
      color: p.muted,
      lineHeight: 1.5,
      name: 'Subtitle',
    },
  )
  els.push(sub)
  const ctaY = Math.min(py + ph - h * 0.1, sub.y + sub.h + h * 0.035)
  button(ctx, els, px + pw * 0.08, ctaY, Math.max(130, pw * 0.28), copy.cta)
  const vx = wide ? w * 0.62 : px
  const vy = wide ? h * 0.16 : py + ph + h * 0.06
  const vw = wide ? w * 0.3 : pw
  const vh = wide ? h * 0.64 : h * 0.28
  if (ctx.image) {
    els.push(IMG(ctx.image, vx, vy, vw, vh, 24))
  } else {
    els.push(
      R(vx, vy, vw, vh, p.panel, { radius: 24, opacity: 0.25, name: 'Visual' }),
      E(vx + vw * 0.3, vy + vh * 0.2, Math.min(vw, vh) * 0.42, Math.min(vw, vh) * 0.42, p.accent, {
        opacity: 0.9,
        name: 'Visual disc',
      }),
      R(vx + vw * 0.18, vy + vh * 0.7, vw * 0.64, Math.max(6, vh * 0.03), p.fg, {
        radius: 6,
        opacity: 0.55,
        name: 'Visual bar',
      }),
    )
  }
  return els
}

const borderColor = (p: StylePalette) =>
  p.dark ? mix(p.panel, '#FFFFFF', 0.16) : mix(p.panel, '#000000', 0.09)

const softSurface = (p: StylePalette) =>
  p.dark ? mix(p.panel, '#FFFFFF', 0.05) : mix(p.panel, p.fg, 0.04)

function sectionTitle(
  els: Element[],
  x: number,
  y: number,
  width: number,
  section: BlueprintSection,
  p: StylePalette,
  size = 15,
) {
  if (!section.title) return
  els.push(
    T(section.title, x, y, {
      fontSize: size,
      weight: 600,
      color: p.fg,
      name: 'Section title',
    }),
  )
  if (section.cta) {
    const el = T(section.cta, 0, y + 2, {
      fontSize: Math.max(10, size - 4),
      weight: 500,
      color: p.accent,
      name: 'Section action',
    })
    el.x = Math.round(x + width - el.w)
    els.push(el)
  }
}

function pill(
  els: Element[],
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  fill: string,
  p: StylePalette,
  opts?: { ghost?: boolean; fontSize?: number },
) {
  els.push(
    R(x, y, width, height, opts?.ghost ? 'transparent' : fill, {
      radius: height / 2,
      stroke: opts?.ghost ? borderColor(p) : undefined,
      strokeWidth: opts?.ghost ? 1 : undefined,
      name: 'Button',
    }),
  )
  const el = T(label, 0, 0, {
    fontSize: opts?.fontSize ?? Math.max(11, Math.round(height * 0.34)),
    weight: 600,
    color: opts?.ghost ? p.fg : readableOn(fill),
    name: 'Button label',
  })
  el.x = Math.round(x + (width - el.w) / 2)
  el.y = Math.round(y + (height - el.h) / 2)
  els.push(el)
}

function buildApp(ctx: BuildCtxFull): Element[] {
  const { w, h, p } = ctx
  const zh = ctx.locale === 'zh-CN'
  const bp = ctx.blueprint
  const pad = 20
  const els: Element[] = [R(0, 0, w, h, p.bg, { radius: 0, name: 'Background' })]

  els.push(
    T('9:41', pad, 15, { fontSize: 12, weight: 600, color: p.fg, name: 'Status time' }),
    R(w - pad - 50, 18, 14, 9, p.fg, { radius: 2, opacity: 0.75, name: 'Signal' }),
    R(w - pad - 32, 18, 12, 9, p.fg, { radius: 2, opacity: 0.6, name: 'Wifi' }),
    R(w - pad - 16, 18, 16, 9, p.fg, { radius: 2, opacity: 0.45, name: 'Battery' }),
  )

  const appName = bp?.appName || ctx.copy.label || ctx.copy.title
  const screen = bp?.screen || ctx.copy.title
  els.push(
    T(appName.slice(0, 18), pad, 44, {
      fontSize: 11,
      weight: 600,
      color: p.muted,
      name: 'App name',
    }),
  )
  const heading = fitTitle(screen, w - pad * 2 - 64, 1, 25, 700)
  els.push(
    T(heading.text, pad, 61, {
      fontSize: heading.size,
      weight: 700,
      color: p.fg,
      name: 'Screen title',
    }),
  )
  const avatarX = w - pad - 34
  els.push(E(avatarX, 56, 34, 34, p.accent, { opacity: 0.92, name: 'Avatar' }))
  const initial = T(appName.trim().charAt(0).toUpperCase() || 'A', 0, 0, {
    fontSize: 14,
    weight: 700,
    color: readableOn(p.accent),
    name: 'Avatar initial',
  })
  initial.x = Math.round(avatarX + (34 - initial.w) / 2)
  initial.y = Math.round(56 + (34 - initial.h) / 2)
  els.push(initial)

  const barH = 64
  const barY = h - barH - 12
  const contentBottom = barY - 14
  const contentX = pad
  const contentW = w - pad * 2
  let y = 108

  const sections = bp?.sections ?? []
  for (const section of sections) {
    if (y > contentBottom - 56) break
    if (section.type === 'hero') {
      const titleSize = 21
      const title = T(wrapText(section.title || ctx.copy.title, contentW - 24, titleSize, 700, 2), contentX, y, {
        fontSize: titleSize,
        weight: 700,
        color: p.fg,
        lineHeight: 1.2,
        name: 'Hero title',
      })
      els.push(title)
      let cursor = y + title.h + 6
      if (section.subtitle || ctx.copy.subtitle) {
        const sub = T(
          wrapText(section.subtitle || ctx.copy.subtitle, contentW - 24, 12, 400, 2),
          contentX,
          cursor,
          {
            fontSize: 12,
            weight: 400,
            color: p.muted,
            lineHeight: 1.45,
            name: 'Hero subtitle',
          },
        )
        els.push(sub)
        cursor += sub.h + 10
      }
      if (section.cta || ctx.copy.cta) {
        pill(els, contentX, cursor, 132, 38, section.cta || ctx.copy.cta, p.accent, p)
        cursor += 38
      }
      y = cursor
    } else if (section.type === 'search') {
      els.push(
        R(contentX, y, contentW, 42, softSurface(p), {
          radius: 12,
          stroke: borderColor(p),
          strokeWidth: 1,
          name: 'Search field',
        }),
        E(contentX + 14, y + 14, 11, 11, p.muted, { opacity: 0.8, name: 'Search icon' }),
        T(section.title || (zh ? '搜索' : 'Search'), contentX + 34, y + 13, {
          fontSize: 12,
          weight: 400,
          color: p.muted,
          name: 'Search placeholder',
        }),
      )
      y += 42
    } else if (section.type === 'chips') {
      let x = contentX
      section.items.slice(0, 4).forEach((item, i) => {
        const el = T(item.title, 0, 0, { fontSize: 12, weight: 600, color: i === 0 ? readableOn(p.accent) : p.fg })
        const cw = Math.round(el.w + 28)
        if (x + cw > contentX + contentW) return
        els.push(R(x, y, cw, 32, i === 0 ? p.accent : softSurface(p), {
          radius: 16,
          stroke: i === 0 ? undefined : borderColor(p),
          strokeWidth: i === 0 ? undefined : 1,
          name: 'Chip',
        }))
        el.x = Math.round(x + (cw - el.w) / 2)
        el.y = Math.round(y + (32 - el.h) / 2)
        els.push(el)
        x += cw + 8
      })
      y += 32
    } else if (section.type === 'cards') {
      sectionTitle(els, contentX, y, contentW, section, p, 14)
      if (section.title) y += 24
      const cols = 2
      const gap = 10
      const cw = (contentW - gap) / cols
      section.items.slice(0, 4).forEach((item, i) => {
        const col = i % cols
        const row = Math.floor(i / cols)
        const cx = contentX + col * (cw + gap)
        const cy = y + row * 96
        if (cy + 90 > contentBottom) return
        els.push(
          R(cx, cy, cw, 88, p.panel, {
            radius: 14,
            stroke: borderColor(p),
            strokeWidth: 1,
            name: 'Content card',
          }),
          R(cx + 12, cy + 12, 34, 34, i % 2 === 0 ? p.accent : p.accent2, {
            radius: 10,
            opacity: 0.9,
            name: 'Card tile',
          }),
        )
        const ft = fitTitle(item.title, cw - 24, 1, 12, 600)
        els.push(
          T(ft.text, cx + 12, cy + 54, {
            fontSize: ft.size,
            weight: 600,
            color: p.fg,
            name: 'Card title',
          }),
          T(item.subtitle || item.meta || '', cx + 12, cy + 71, {
            fontSize: 10,
            weight: 400,
            color: p.muted,
            name: 'Card meta',
          }),
        )
      })
      const rows = Math.ceil(Math.min(4, section.items.length) / cols)
      y += rows * 96
    } else if (section.type === 'list' || section.type === 'profile' || section.type === 'table') {
      sectionTitle(els, contentX, y, contentW, section, p, 14)
      if (section.title) y += 24
      const rows = section.items.slice(0, section.type === 'profile' ? 2 : 4)
      rows.forEach((item, i) => {
        const rh = section.type === 'profile' ? 64 : 52
        if (y + rh > contentBottom) return
        if (i > 0) {
          els.push(
            R(contentX + (section.type === 'profile' ? 0 : 46), y, contentW - (section.type === 'profile' ? 0 : 46), 1, p.fg, {
              opacity: 0.08,
              name: 'Row divider',
            }),
          )
        }
        const lead = section.type === 'profile' ? 44 : 34
        els.push(
          E(contentX, y + (rh - lead) / 2, lead, lead, i === 0 ? p.accent : p.accent2, {
            opacity: 0.9,
            name: 'Row avatar',
          }),
        )
        const tx = contentX + lead + 12
        const rowFit = fitTitle(item.title, contentW - lead - 12 - 68, 1, section.type === 'profile' ? 14 : 12.5, 600)
        const subFit = fitTitle(item.subtitle || item.tag || '', contentW - lead - 12 - 68, 1, 10.5, 400)
        els.push(
          T(rowFit.text, tx, y + 9, {
            fontSize: section.type === 'profile' ? 14 : 12.5,
            weight: 600,
            color: p.fg,
            name: 'Row title',
          }),
          T(subFit.text, tx, y + 28, {
            fontSize: 10.5,
            weight: 400,
            color: p.muted,
            name: 'Row subtitle',
          }),
        )
        const trailing = item.value || item.meta
        if (trailing) {
          const el = T(trailing, 0, y + (section.type === 'profile' ? 12 : 10), {
            fontSize: 10.5,
            weight: 500,
            color: section.type === 'profile' ? p.accent : p.muted,
            name: 'Row meta',
          })
          el.x = Math.round(contentX + contentW - el.w)
          els.push(el)
        }
        y += rh
      })
    } else if (section.type === 'stats') {
      const count = Math.min(3, Math.max(1, section.items.length))
      const gap = 8
      const cw = (contentW - gap * (count - 1)) / count
      section.items.slice(0, count).forEach((item, i) => {
        const cx = contentX + i * (cw + gap)
        els.push(
          R(cx, y, cw, 70, p.panel, {
            radius: 12,
            stroke: borderColor(p),
            strokeWidth: 1,
            name: 'Stat card',
          }),
          T(item.title, cx + 10, y + 11, {
            fontSize: 9.5,
            weight: 500,
            color: p.muted,
            name: 'Stat label',
          }),
          T(item.value || item.meta || '—', cx + 10, y + 30, {
            fontSize: 18,
            weight: 700,
            color: p.fg,
            name: 'Stat value',
          }),
        )
        if (item.tag) {
          els.push(
            T(item.tag, cx + 10, y + 53, {
              fontSize: 9,
              weight: 600,
              color: p.accent,
              name: 'Stat delta',
            }),
          )
        }
      })
      y += 70
    } else if (section.type === 'chart') {
      sectionTitle(els, contentX, y, contentW, section, p, 14)
      if (section.title) y += 24
      const chartH = 132
      els.push(
        R(contentX, y, contentW, chartH, p.panel, {
          radius: 14,
          stroke: borderColor(p),
          strokeWidth: 1,
          name: 'Chart panel',
        }),
      )
      const bars = 9
      const baseY = y + chartH - 18
      const maxBar = chartH - 34
      const gap = contentW / bars
      for (let i = 0; i < bars; i += 1) {
        const bh = 16 + ctx.rng() * maxBar * 0.82
        els.push(
          R(
            contentX + gap * i + gap * 0.28,
            baseY - bh,
            Math.max(6, gap * 0.44),
            bh,
            i === bars - 1 ? p.accent : p.accent2,
            { radius: 4, opacity: i === bars - 1 ? 1 : 0.55, name: 'Bar' },
          ),
        )
      }
      y += chartH
    } else if (section.type === 'media') {
      const mh = 132
      if (ctx.image) {
        els.push(IMG(ctx.image, contentX, y, contentW, mh, 16, 'Media'))
      } else {
        els.push(
          R(contentX, y, contentW, mh, p.bg2, { radius: 16, name: 'Media' }),
          E(contentX + contentW * 0.12, y + mh * 0.2, mh * 0.55, mh * 0.55, p.accent, {
            opacity: 0.75,
            name: 'Media disc',
          }),
        )
        sectionTitle(els, contentX + contentW * 0.52, y + mh * 0.32, contentW * 0.42, section, p, 14)
      }
      y += mh
    } else if (section.type === 'banner') {
      els.push(
        R(contentX, y, contentW, 74, p.accent, { radius: 14, name: 'Banner' }),
        T(section.title || ctx.copy.title, contentX + 14, y + 14, {
          fontSize: 14,
          weight: 700,
          color: readableOn(p.accent),
          name: 'Banner title',
        }),
        T(section.subtitle || ctx.copy.subtitle, contentX + 14, y + 36, {
          fontSize: 10.5,
          weight: 400,
          color: readableOn(p.accent),
          opacity: 0.82,
          name: 'Banner subtitle',
        }),
      )
      if (section.cta) {
        const cw = Math.max(84, section.cta.length * 7 + 24)
        pill(
          els,
          contentX + contentW - cw - 14,
          y + 20,
          cw,
          34,
          section.cta,
          readableOn(p.accent),
          p,
        )
      }
      y += 74
    } else if (section.type === 'form') {
      sectionTitle(els, contentX, y, contentW, section, p, 14)
      if (section.title) y += 24
      section.items.slice(0, 2).forEach((item, i) => {
        els.push(
          R(contentX, y, contentW, 38, softSurface(p), {
            radius: 10,
            stroke: borderColor(p),
            strokeWidth: 1,
            name: 'Form field',
          }),
          T(item.title || item.subtitle || '', contentX + 12, y + 11, {
            fontSize: 11,
            weight: 400,
            color: i === 0 ? p.muted : p.muted,
            name: 'Form label',
          }),
        )
        y += 46
      })
      if (section.cta || ctx.copy.cta) {
        pill(els, contentX, y, contentW, 40, section.cta || ctx.copy.cta, p.accent, p)
        y += 40
      }
    }
    y += 18
  }

  els.push(
    R(0, barY, w, barH, p.panel, { radius: 0, name: 'Tab bar' }),
    R(0, barY, w, 1, p.fg, { opacity: 0.08, name: 'Tab bar border' }),
  )
  const nav = (bp?.nav ?? []).slice(0, 5)
  const tabs = nav.length >= 3 ? nav : zh ? ['首页', '发现', '收藏', '我的'] : ['Home', 'Discover', 'Saved', 'Profile']
  const slot = w / tabs.length
  tabs.forEach((label, i) => {
    const active = i === Math.max(0, tabs.indexOf(bp?.screen ?? ''))
    const cx = slot * i + slot / 2
    els.push(
      R(cx - 9, barY + 13, 18, 18, active ? p.accent : p.muted, {
        radius: 6,
        opacity: active ? 1 : 0.55,
        name: 'Tab icon',
      }),
    )
    const el = T(label, 0, barY + 37, {
      fontSize: 9.5,
      weight: active ? 600 : 500,
      color: active ? p.accent : p.muted,
      name: 'Tab label',
    })
    el.x = Math.round(cx - el.w / 2)
    els.push(el)
  })
  els.push(
    R(w * 0.36, h - 6, w * 0.28, 3, p.fg, {
      radius: 2,
      opacity: 0.4,
      name: 'Home indicator',
    }),
  )
  return els
}

function buildWebapp(ctx: BuildCtxFull): Element[] {
  const { w, h, p } = ctx
  const zh = ctx.locale === 'zh-CN'
  const bp = ctx.blueprint
  const sideW = 236
  const topH = 64
  const pad = 40
  const contentX = sideW + pad
  const contentW = w - sideW - pad * 2
  const els: Element[] = [
    R(0, 0, w, h, p.bg, { radius: 0, name: 'Background' }),
    R(0, 0, sideW, h, softSurface(p), { radius: 0, name: 'Sidebar' }),
    R(sideW, 0, 1, h, p.fg, { opacity: 0.07, name: 'Sidebar border' }),
    R(sideW, 0, w - sideW, topH, p.bg, { radius: 0, name: 'Top bar' }),
    R(sideW, topH, w - sideW, 1, p.fg, { opacity: 0.07, name: 'Top bar border' }),
  ]

  const appName = bp?.appName || ctx.copy.label || 'Workspace'
  els.push(
    R(24, 24, 28, 28, p.accent, { radius: 8, name: 'Logo' }),
    T(appName.slice(0, 22), 60, 29, {
      fontSize: 14,
      weight: 700,
      color: p.fg,
      name: 'Product name',
    }),
  )

  const nav = (bp?.nav ?? []).slice(0, 7)
  const items = nav.length >= 3 ? nav : zh ? ['概览', '项目', '客户', '报告', '设置'] : ['Overview', 'Projects', 'Customers', 'Reports', 'Settings']
  items.forEach((label, i) => {
    const active = i === Math.max(0, items.indexOf(bp?.screen ?? ''))
    const ny = 92 + i * 42
    if (active) {
      els.push(R(12, ny - 9, sideW - 24, 36, p.accent, { radius: 9, opacity: 0.14, name: 'Nav active' }))
    }
    els.push(
      R(24, ny, 14, 14, active ? p.accent : p.muted, {
        radius: 4,
        opacity: active ? 1 : 0.5,
        name: 'Nav icon',
      }),
      T(label, 48, ny - 2, {
        fontSize: 12.5,
        weight: active ? 600 : 500,
        color: active ? p.accent : p.muted,
        name: 'Nav item',
      }),
    )
  })

  els.push(
    E(24, h - 66, 32, 32, p.accent2, { opacity: 0.9, name: 'User avatar' }),
    T(zh ? '林可' : 'Lin Ke', 66, h - 62, {
      fontSize: 12,
      weight: 600,
      color: p.fg,
      name: 'User name',
    }),
    T(zh ? '产品设计师' : 'Product designer', 66, h - 45, {
      fontSize: 10.5,
      weight: 400,
      color: p.muted,
      name: 'User role',
    }),
  )

  els.push(
    R(contentX, 16, 360, 34, softSurface(p), {
      radius: 9,
      stroke: borderColor(p),
      strokeWidth: 1,
      name: 'Search field',
    }),
    E(contentX + 14, 28, 10, 10, p.muted, { opacity: 0.8, name: 'Search icon' }),
    T(zh ? '搜索项目、客户或文件' : 'Search projects, customers or files', contentX + 32, 26, {
      fontSize: 11,
      weight: 400,
      color: p.muted,
      name: 'Search placeholder',
    }),
    E(w - 44, 20, 26, 26, p.accent2, { opacity: 0.9, name: 'Top avatar' }),
  )
  bp?.actions.slice(1, 3).forEach((action, i) => {
    const el = T(action, 0, 28, {
      fontSize: 11,
      weight: 500,
      color: p.muted,
      name: 'Top action',
    })
    el.x = Math.round(w - 90 - el.w - i * 110)
    els.push(el)
  })

  let y = topH + 36
  const heading = fitTitle(bp?.screen || ctx.copy.title, contentW - 220, 1, 30, 700)
  els.push(
    T(heading.text, contentX, y, {
      fontSize: heading.size,
      weight: 700,
      color: p.fg,
      name: 'Page title',
    }),
    T(ctx.copy.subtitle, contentX, y + heading.size + 12, {
      fontSize: 12.5,
      weight: 400,
      color: p.muted,
      name: 'Page subtitle',
    }),
  )
  const primary = bp?.actions[0] || ctx.copy.cta || (zh ? '新建' : 'Create')
  const pw = Math.max(110, primary.length * 8 + 40)
  pill(els, contentX + contentW - pw, y - 4, pw, 38, primary, p.accent, p)
  y += heading.size + 42

  const bottom = h - 36
  const sections = bp?.sections ?? []
  for (const section of sections) {
    if (y > bottom - 80) break
    if (section.type === 'hero' || section.type === 'banner') {
      const banner = section.type === 'banner'
      const bh = section.subtitle ? 104 : 86
      els.push(
        R(contentX, y, contentW, bh, banner ? p.accent : p.panel, {
          radius: 16,
          opacity: 1,
          name: 'Feature banner',
        }),
      )
      const ink = banner ? readableOn(p.accent) : p.fg
      els.push(
        T(section.title || ctx.copy.title, contentX + 24, y + 20, {
          fontSize: 18,
          weight: 700,
          color: ink,
          name: 'Banner title',
        }),
        T(section.subtitle || ctx.copy.subtitle, contentX + 24, y + 46, {
          fontSize: 12,
          weight: 400,
          color: ink,
          opacity: banner ? 0.85 : 0.72,
          name: 'Banner subtitle',
        }),
      )
      if (section.cta) {
        pill(
          els,
          contentX + contentW - 150,
          y + bh / 2 - 17,
          126,
          34,
          section.cta,
          banner ? readableOn(p.accent) : p.accent,
          p,
        )
      }
      y += bh
    } else if (section.type === 'stats') {
      const count = Math.min(4, Math.max(1, section.items.length))
      const gap = 16
      const cw = (contentW - gap * (count - 1)) / count
      section.items.slice(0, count).forEach((item, i) => {
        const cx = contentX + i * (cw + gap)
        els.push(
          R(cx, y, cw, 96, p.panel, {
            radius: 14,
            stroke: borderColor(p),
            strokeWidth: 1,
            name: 'Stat card',
          }),
          T(item.title, cx + 18, y + 18, {
            fontSize: 10.5,
            weight: 500,
            color: p.muted,
            name: 'Stat label',
          }),
          T(item.value || item.meta || '—', cx + 18, y + 40, {
            fontSize: 24,
            weight: 700,
            color: p.fg,
            name: 'Stat value',
          }),
        )
        if (item.tag) {
          els.push(
            T(item.tag, cx + 18, y + 72, {
              fontSize: 10.5,
              weight: 600,
              color: p.accent,
              name: 'Stat delta',
            }),
          )
        }
      })
      y += 96
    } else if (section.type === 'chart') {
      const bh = 218
      els.push(
        R(contentX, y, contentW, bh, p.panel, {
          radius: 16,
          stroke: borderColor(p),
          strokeWidth: 1,
          name: 'Chart panel',
        }),
        T(section.title || (zh ? '趋势' : 'Trend'), contentX + 22, y + 18, {
          fontSize: 13,
          weight: 600,
          color: p.fg,
          name: 'Chart title',
        }),
      )
      const bars = 12
      const baseY = y + bh - 26
      const maxBar = bh - 62
      const gap = (contentW - 44) / bars
      for (let i = 0; i < bars; i += 1) {
        const bhBar = 14 + ctx.rng() * maxBar * 0.86
        els.push(
          R(
            contentX + 22 + gap * i + gap * 0.24,
            baseY - bhBar,
            Math.max(8, gap * 0.5),
            bhBar,
            i % 4 === 3 ? p.accent : p.accent2,
            { radius: 4, opacity: i % 4 === 3 ? 1 : 0.5, name: 'Bar' },
          ),
        )
      }
      els.push(R(contentX + 22, baseY, contentW - 44, 1, p.fg, { opacity: 0.1, name: 'Baseline' }))
      y += bh
    } else if (section.type === 'table') {
      const rows = section.items.slice(0, 5)
      const headerH = 38
      const rowH = 46
      const bh = headerH + rows.length * rowH + 12
      if (y + bh > bottom) break
      els.push(
        R(contentX, y, contentW, bh, p.panel, {
          radius: 16,
          stroke: borderColor(p),
          strokeWidth: 1,
          name: 'Table panel',
        }),
      )
      els.push(
        T(section.title || (zh ? '列表' : 'Overview'), contentX + 22, y + 13, {
          fontSize: 13,
          weight: 600,
          color: p.fg,
          name: 'Table title',
        }),
      )
      if (section.cta) {
        const el = T(section.cta, 0, y + 15, { fontSize: 10.5, weight: 500, color: p.accent })
        el.x = Math.round(contentX + contentW - 22 - el.w)
        els.push(el)
      }
      const columns =
        section.columns?.length
          ? section.columns
          : zh
            ? ['名称', '负责人', '状态', '更新']
            : ['Name', 'Owner', 'Status', 'Updated']
      const colX = [22, 0.44, 0.66, 0.84].map((v, i) =>
        i === 0 ? contentX + 22 : contentX + contentW * (v as number),
      )
      columns.slice(0, 4).forEach((col, i) => {
        els.push(
          T(col, colX[i], y + headerH + 2, {
            fontSize: 10,
            weight: 600,
            color: p.muted,
            name: 'Column label',
          }),
        )
      })
      const headerLineY = y + headerH + 22
      rows.forEach((item, r) => {
        const ry = headerLineY + r * rowH
        if (r > 0) {
          els.push(
            R(contentX + 22, ry - 8, contentW - 44, 1, p.fg, { opacity: 0.06, name: 'Row divider' }),
          )
        }
        const nameFit = fitTitle(item.title, contentW * 0.36, 1, 12, 600)
        const ownerFit = fitTitle(item.subtitle || '', contentW * 0.18, 1, 11, 400)
        const metaFit = fitTitle(item.meta || '', contentW * 0.13, 1, 11, 400)
        els.push(
          T(nameFit.text, colX[0], ry + 2, {
            fontSize: 12,
            weight: 600,
            color: p.fg,
            name: 'Cell name',
          }),
          T(ownerFit.text, colX[1], ry + 3, {
            fontSize: 11,
            weight: 400,
            color: p.muted,
            name: 'Cell owner',
          }),
          T(metaFit.text, colX[3], ry + 3, {
            fontSize: 11,
            weight: 400,
            color: p.muted,
            name: 'Cell updated',
          }),
        )
        const status = item.value || item.tag
        if (status) {
          const statusFit = fitTitle(status, contentW * 0.15, 1, 10, 600)
          const sw = Math.max(64, statusFit.text.length * 7.5 + 22)
          els.push(
            R(colX[2] - 6, ry - 3, sw, 24, p.accent, { radius: 12, opacity: 0.14, name: 'Status pill' }),
            T(statusFit.text, colX[2] + 4, ry + 2, {
              fontSize: 10,
              weight: 600,
              color: p.accent,
              name: 'Status text',
            }),
          )
        }
      })
      y += bh
    } else if (section.type === 'cards') {
      sectionTitle(els, contentX, y, contentW, section, p, 13)
      y += section.title ? 28 : 0
      const items = section.items.slice(0, 3)
      const gap = 16
      const cw = (contentW - gap * (items.length - 1)) / Math.max(1, items.length)
      items.forEach((item, i) => {
        const cx = contentX + i * (cw + gap)
        const titleFit = fitTitle(item.title, cw - 32, 1, 12.5, 600)
        const metaFit = fitTitle(item.subtitle || item.meta || '', cw - 32, 1, 11, 400)
        els.push(
          R(cx, y, cw, 112, p.panel, {
            radius: 14,
            stroke: borderColor(p),
            strokeWidth: 1,
            name: 'Content card',
          }),
          R(cx + 16, y + 16, 30, 30, i % 2 === 0 ? p.accent : p.accent2, {
            radius: 8,
            opacity: 0.9,
            name: 'Card icon',
          }),
          T(titleFit.text, cx + 16, y + 56, {
            fontSize: 12.5,
            weight: 600,
            color: p.fg,
            name: 'Card title',
          }),
          T(metaFit.text, cx + 16, y + 76, {
            fontSize: 11,
            weight: 400,
            color: p.muted,
            name: 'Card meta',
          }),
        )
      })
      y += 112
    } else if (section.type === 'list' || section.type === 'profile' || section.type === 'form') {
      const rows = section.items.slice(0, section.type === 'form' ? 3 : 4)
      const bh = 44 + rows.length * 48
      if (y + bh > bottom) break
      els.push(
        R(contentX, y, contentW, bh, p.panel, {
          radius: 16,
          stroke: borderColor(p),
          strokeWidth: 1,
          name: 'List panel',
        }),
      )
      const title = section.title || (section.type === 'form' ? (zh ? '详情' : 'Details') : zh ? '最新动态' : 'Activity')
      els.push(T(title, contentX + 22, y + 14, { fontSize: 13, weight: 600, color: p.fg, name: 'List title' }))
      rows.forEach((item, i) => {
        const ry = y + 48 + i * 48
        const itemFit = fitTitle(item.title, contentW - 62 - 22 - 90, 1, 12, 600)
        const metaFit = fitTitle(item.subtitle || item.tag || '', contentW - 62 - 22 - 90, 1, 10.5, 400)
        els.push(
          E(contentX + 22, ry + 6, 28, 28, i === 0 ? p.accent : p.accent2, {
            opacity: 0.9,
            name: 'List avatar',
          }),
          T(itemFit.text, contentX + 62, ry + 6, {
            fontSize: 12,
            weight: 600,
            color: p.fg,
            name: 'List item',
          }),
          T(metaFit.text, contentX + 62, ry + 24, {
            fontSize: 10.5,
            weight: 400,
            color: p.muted,
            name: 'List meta',
          }),
        )
        const trailing = item.meta || item.value
        if (trailing) {
          const el = T(trailing, 0, ry + 12, { fontSize: 10.5, weight: 400, color: p.muted })
          el.x = Math.round(contentX + contentW - 22 - el.w)
          els.push(el)
        }
      })
      y += bh
    } else if (section.type === 'media' || section.type === 'search' || section.type === 'chips') {
      const mh = section.type === 'media' ? 180 : 48
      if (ctx.image && section.type === 'media') {
        els.push(IMG(ctx.image, contentX, y, contentW, mh, 16, 'Media'))
      } else {
        els.push(
          R(contentX, y, contentW, mh, p.panel, {
            radius: 16,
            stroke: borderColor(p),
            strokeWidth: 1,
            name: 'Content panel',
          }),
          T(section.title || section.items[0]?.title || '', contentX + 22, y + 16, {
            fontSize: 13,
            weight: 600,
            color: p.fg,
            name: 'Panel title',
          }),
        )
      }
      y += mh
    }
    y += 20
  }
  return els
}

interface BuildExtras {
  growth: string
  statLabels: [string, string]
  statValues: [string, string]
  chartLabel: string
  navLabels: string[]
  mobileGreeting: string
  mobileHeading: string
  mobileDate: string
  tasks: { title: string; meta: string }[]
  localeQuote: [string, string]
}

type BuildCtxFull = BuildCtx & BuildExtras & {
  locale?: Locale
  blueprint?: PageBlueprint
}

function buildElements(layout: StyleLayout, intent: DesignIntent, artboard: Artboard, locale: Locale): Element[] {
  const ctx: BuildCtxFull = {
    w: artboard.w,
    h: artboard.h,
    p: intent.palette,
    copy: {
      title: intent.title,
      subtitle: intent.subtitle,
      label: intent.label,
      cta: intent.cta,
      meta: intent.meta,
    },
    rng: mulberry32(intent.seed),
    density: intent.density,
    titleScale: intent.titleScale ?? 1,
    image: intent.image,
    growth: locale === 'zh-CN' ? '↗ 24%' : '↗ 24%',
    statLabels: locale === 'zh-CN' ? ['收入', '活跃用户'] : ['REVENUE', 'ACTIVE USERS'],
    statValues: ['$48,210', '12,840'],
    chartLabel: locale === 'zh-CN' ? '每周活跃度' : 'Weekly activity',
    navLabels: locale === 'zh-CN' ? ['概览', '报告', '客户', '设置'] : ['Overview', 'Reports', 'Customers', 'Settings'],
    mobileGreeting: locale === 'zh-CN' ? '周二 · 10 月 14 日' : 'Tuesday · Oct 14',
    mobileHeading: locale === 'zh-CN' ? '今天' : 'Today',
    mobileDate: locale === 'zh-CN' ? '3 项任务 · 2 个提醒' : '3 tasks · 2 reminders',
    tasks:
      locale === 'zh-CN'
        ? [
            { title: '设计评审', meta: '10:30 — 11:15' },
            { title: '整理发布说明', meta: '9:00' },
          ]
        : [
            { title: 'Design review', meta: '10:30 — 11:15' },
            { title: 'Send launch notes', meta: '9:00' },
          ],
    localeQuote: locale === 'zh-CN' ? ['「', '」'] : ['“', '”'],
    locale,
    blueprint: intent.blueprint,
  }
  switch (layout) {
    case 'app':
      return buildApp(ctx)
    case 'webapp':
      return buildWebapp(ctx)
    case 'typography':
      return buildTypography(ctx)
    case 'social':
      return buildSocial(ctx)
    case 'card':
      return buildCard(ctx)
    case 'landing':
      return buildLanding(ctx)
    case 'dashboard':
      return buildDashboard(ctx)
    case 'mobile':
      return buildMobile(ctx)
    case 'gradient':
      return buildGradient(ctx)
    case 'poster':
    default:
      return buildPoster(ctx)
  }
}

const LAYOUT_PATTERNS: Array<[StyleLayout, RegExp]> = [
  ['webapp', /后台|管理|工作台|控制台|数据面板|仪表盘|dashboard|analytics|admin|web app|webapp/i],
  ['app', /\bapp\b|应用|移动端|手机|小程序|app ui|mobile app|mobile screen|\bios\b|\bandroid\b/i],
  ['dashboard', /数据看板|报表页/i],
  ['typography', /字体|排版|字阶|typography|type specimen/i],
  ['landing', /落地页|首页|官网|网站|网页|landing|website|homepage|hero/i],
  ['mobile', /手机|移动应用|mockup|iphone/i],
  ['card', /卡片|语录|引言|\bquote\b|\bcard\b/i],
  ['social', /社交|动态|帖子|朋友圈|instagram|social|posts?/i],
  ['gradient', /渐变横幅|横幅|banner/i],
  ['poster', /海报|封面|poster|cover|key visual/i],
]

function explicitLayout(prompt: string): StyleLayout | null {
  for (const [layout, pattern] of LAYOUT_PATTERNS) {
    if (pattern.test(prompt)) return layout
  }
  return null
}

const PALETTE_PATTERNS: Array<[string, RegExp]> = [
  ['midnight', /深色|暗色|黑色|dark|midnight|night/i],
  ['noir', /黑白|单色|monochrome|noir|black and white/i],
  ['aurora', /渐变|霓虹|极光|gradient|aurora|neon/i],
  ['sunset', /暖色|橙色|落日|warm|sunset|orange/i],
  ['forest', /森林|绿色|自然|forest|green|nature/i],
  ['ocean', /深海|蓝色|科技感|ocean|blue|tech/i],
  ['lavender', /紫色|薰衣草|浪漫|purple|lavender/i],
  ['berry', /粉色|玫瑰|berry|pink|rose/i],
  ['ivory', /米色|沙色|纸张|编辑感|ivory|sand|paper|editorial|cream/i],
  ['mono', /极简|简约|minimal|simple|clean/i],
]

function detectPaletteKey(prompt: string): string | null {
  for (const [key, pattern] of PALETTE_PATTERNS) {
    if (pattern.test(prompt)) return key
  }
  return null
}

function detectHex(prompt: string): string | null {
  const match = prompt.match(/#([0-9a-fA-F]{6})\b/)
  return match ? `#${match[1].toUpperCase()}` : null
}

function ratioArtboard(prompt: string): Artboard | null {
  const size = prompt.match(/(\d{3,4})\s*[x×*]\s*(\d{3,4})/i)
  if (size) {
    const w = clamp(Number(size[1]), 320, 3000)
    const h = clamp(Number(size[2]), 320, 3000)
    return { w, h }
  }
  const ratio = prompt.match(/(\d{1,2})\s*[:：]\s*(\d{1,2})/)
  if (ratio) {
    const a = Number(ratio[1])
    const b = Number(ratio[2])
    if (a >= 1 && b >= 1 && a <= 20 && b <= 20) {
      const long = 1080
      const short = Math.round((long * Math.min(a, b)) / Math.max(a, b))
      return a >= b ? { w: long, h: short } : { w: short, h: long }
    }
  }
  if (/竖版|竖屏|portrait|vertical/i.test(prompt)) return { w: 1080, h: 1350 }
  if (/横版|横屏|landscape|horizontal/i.test(prompt)) return { w: 1600, h: 900 }
  if (/方形|正方形|square/i.test(prompt)) return { w: 1080, h: 1080 }
  return null
}

function baseArtboard(layout: StyleLayout): Artboard {
  switch (layout) {
    case 'app':
      return { w: 390, h: 844 }
    case 'webapp':
      return { w: 1440, h: 900 }
    case 'poster':
    case 'typography':
    case 'social':
      return { w: 1080, h: 1350 }
    case 'card':
      return { w: 1080, h: 1080 }
    case 'mobile':
      return { w: 1080, h: 1920 }
    case 'gradient':
      return { w: 1280, h: 640 }
    case 'landing':
    case 'dashboard':
    default:
      return { w: 1280, h: 800 }
  }
}

const DEFAULT_COPY: Record<StyleLayout, { zh: Copy; en: Copy }> = {
  app: {
    zh: {
      title: '今天',
      subtitle: '找到适合此刻的声音。',
      label: '潮汐',
      cta: '开始收听',
      meta: '4 个新推荐',
    },
    en: {
      title: 'Today',
      subtitle: 'Find the right sound for right now.',
      label: 'Tide',
      cta: 'Start listening',
      meta: '4 new picks',
    },
  },
  webapp: {
    zh: {
      title: '概览',
      subtitle: '团队本周的工作进展与关键指标。',
      label: 'Orbit',
      cta: '新建项目',
      meta: '更新于 2 分钟前',
    },
    en: {
      title: 'Overview',
      subtitle: "Your team's progress and key metrics this week.",
      label: 'Orbit',
      cta: 'New project',
      meta: 'Updated 2 min ago',
    },
  },
  poster: {
    zh: {
      title: '形式与留白',
      subtitle: '给在意细节的人。',
      label: 'STUDIO / 2026',
      cta: '了解更多',
      meta: 'STUDIO EDITION',
    },
    en: {
      title: 'Form & space',
      subtitle: 'For people who notice.',
      label: 'STUDIO / 2026',
      cta: 'Learn more',
      meta: 'STUDIO EDITION',
    },
  },
  typography: {
    zh: {
      title: '对比研究',
      subtitle: '展示字体与正文字体的关系。',
      label: 'TYPE SPECIMEN / 01',
      cta: '查看字体',
      meta: 'SPECIMEN NO. 04',
    },
    en: {
      title: 'A study in contrast',
      subtitle: 'Display and text, in conversation.',
      label: 'TYPE SPECIMEN / 01',
      cta: 'View type',
      meta: 'SPECIMEN NO. 04',
    },
  },
  social: {
    zh: {
      title: '让复杂，安静下来。',
      subtitle: 'Studio North · 产品设计',
      label: 'Studio North',
      cta: '2 小时前 · 128 次喜欢',
      meta: '2 小时前 · 128 次喜欢',
    },
    en: {
      title: 'A quieter interface for a louder world.',
      subtitle: 'Studio North · Product design',
      label: 'Studio North',
      cta: '2h · 128 likes',
      meta: '2h · 128 likes',
    },
  },
  card: {
    zh: {
      title: '先安静，再清晰。',
      subtitle: '关于设计、耐心，以及少即是多。',
      label: 'Nora Chen',
      cta: '阅读全文',
      meta: '12:40 PM · 2026 年 10 月',
    },
    en: {
      title: 'Quiet first, clear second.',
      subtitle: 'Notes on design, patience and leaving things out.',
      label: 'Nora Chen',
      cta: 'Read more',
      meta: '12:40 PM · Oct 2026',
    },
  },
  landing: {
    zh: {
      title: '少一点，\n更好。',
      subtitle: '为在意细节的团队打造的小型工作室。',
      label: 'STUDIO',
      cta: '开始合作',
      meta: '精选作品 2022 — 2026',
    },
    en: {
      title: 'Build less,\nbetter.',
      subtitle: 'A small studio for teams who care about details.',
      label: 'STUDIO',
      cta: 'Start a project',
      meta: 'Selected work 2022 — 2026',
    },
  },
  dashboard: {
    zh: {
      title: '一眼看清',
      subtitle: '你的工作区概况',
      label: 'OVERVIEW',
      cta: '查看报告',
      meta: '$48,210',
    },
    en: {
      title: 'Everything at a glance',
      subtitle: 'Your workspace, in one view',
      label: 'OVERVIEW',
      cta: 'View reports',
      meta: '$48,210',
    },
  },
  mobile: {
    zh: {
      title: '轻松开始',
      subtitle: '把今天安排得刚刚好。',
      label: 'MOBILE / 01',
      cta: '添加任务',
      meta: '9:41',
    },
    en: {
      title: 'Make it easy to begin.',
      subtitle: 'Plan your day, calmly.',
      label: 'MOBILE / 01',
      cta: 'Add task',
      meta: '9:41',
    },
  },
  gradient: {
    zh: {
      title: '柔和系统',
      subtitle: '为数字产品构建的视觉语言。',
      label: 'BRAND / 2026',
      cta: '探索',
      meta: 'BRAND SYSTEM 01',
    },
    en: {
      title: 'Soft systems.',
      subtitle: 'A visual language for digital products.',
      label: 'BRAND / 2026',
      cta: 'Explore',
      meta: 'BRAND SYSTEM 01',
    },
  },
}

const QUOTED = /["“”「」『』]([^"“”「」『』]{2,48})["“”「」『』]/

function cleanTopic(prompt: string, locale: Locale): string | null {
  let s = prompt.replace(/["“”「」『』]/g, ' ').trim()
  if (locale === 'zh-CN') {
    s = s
      .replace(
        /帮我|请|想要|需要|生成|设计|制作|做|来|一张|一个|一套|一份|一款|关于|用|按照|根据|参考|风格|感觉|主题是|主题为|内容是|内容为|叫做|名为|海报|封面|卡片|页面|网站|首页|落地页|界面|社交|动态|帖子|数据|面板|仪表盘|横幅|字体|排版|图片|照片|案例|模板|极简|简约|简洁|深色|暗色|浅色|亮色|渐变|霓虹|暖色|冷色|高级感|高级|现代|复古|科技感|未来感|可爱|活泼|大气|温柔|清新|黑白|的|了|吧|谢谢|一下/g,
        ' ',
      )
      .replace(/[，。！？,.!?；;:：]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    return s.length >= 2 ? s.slice(0, 24) : null
  }
  s = s
    .replace(
      /\b(please|help|me|make|create|design|generate|build|a|an|the|for|with|using|in|style|poster|cover|card|page|website|landing|dashboard|image|photo|about|of|and|to|new|minimal|minimalist|simple|clean|dark|light|gradient|bold|modern|retro|tech|elegant|playful|pastel|theme|topic|warm|cool)\b/gi,
      ' ',
    )
    .replace(/[,.!?;:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s) return null
  const words = s.split(' ').slice(0, 5).join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function isDarkRequest(prompt: string) {
  return /深色|暗色|黑色|dark|midnight|noir/i.test(prompt)
}

function isLightRequest(prompt: string) {
  return /浅色|亮色|白色|light|pale/i.test(prompt)
}

function rotatedPaletteKey(current: string, seed: number): string {
  const keys = Object.keys(AI_PALETTES)
  const index = keys.indexOf(current)
  return keys[(index + 1 + (seed % (keys.length - 1))) % keys.length] ?? 'aurora'
}

export function designSummary(styleName: string, intent: DesignIntent, locale: Locale): string {
  if (intent.skillName) return intent.skillName[locale]
  const paletteLabel =
    intent.paletteKey === 'custom'
      ? locale === 'zh-CN'
        ? '图片配色'
        : 'Image palette'
      : intent.paletteKey === 'ai'
        ? locale === 'zh-CN'
          ? 'AI 配色'
          : 'AI palette'
        : paletteName(intent.paletteKey)[locale]
  return `${styleName} · ${paletteLabel}`
}

export function paletteHexes(palette: StylePalette): string[] {
  return [palette.accent, palette.accent2, palette.bg2, palette.fg].filter(
    (c, i, arr) => arr.indexOf(c) === i,
  )
}

const PLAN_HEX = /^#[0-9A-Fa-f]{6}$/

function planColor(value: string | undefined, fallback: string): string {
  return typeof value === 'string' && PLAN_HEX.test(value) ? value : fallback
}

function planPalette(plan: AiDesignPlan, skill?: StyleSkill): StylePalette {
  const base = skill?.palette ?? getPalette(DEFAULT_LAYOUT_PALETTE[plan.layout] ?? 'aurora')
  const palette: StylePalette = {
    bg: planColor(plan.palette?.bg, base.bg),
    bg2: planColor(plan.palette?.bg2, base.bg2),
    accent: planColor(plan.palette?.accent, base.accent),
    accent2: planColor(plan.palette?.accent2, base.accent2),
    fg: planColor(plan.palette?.fg, base.fg),
    muted: planColor(plan.palette?.muted, base.muted),
    panel: planColor(plan.palette?.panel, base.panel),
    dark: false,
  }
  palette.dark = luminance(palette.bg) < 0.5
  if (Math.abs(luminance(palette.bg) - luminance(palette.fg)) < 0.28) {
    palette.fg = readableOn(palette.bg)
  }
  return palette
}

export function skillFromPlan(plan: AiDesignPlan, locale: Locale): StyleSkill | undefined {
  const source = plan.styleSkill
  if (!source) return undefined
  const pair = (value: string) => ({ 'zh-CN': value, 'en-US': value })
  const base: Omit<StylePalette, 'dark'> = plan.palette
  const palette: StylePalette = {
    bg: planColor(source.palette?.bg, base.bg),
    bg2: planColor(source.palette?.bg2, base.bg2),
    accent: planColor(source.palette?.accent, base.accent),
    accent2: planColor(source.palette?.accent2, base.accent2),
    fg: planColor(source.palette?.fg, base.fg),
    muted: planColor(source.palette?.muted, base.muted),
    panel: planColor(source.palette?.panel, base.panel),
    dark: false,
  }
  palette.dark = luminance(palette.bg) < 0.5
  const displaySize =
    source.layout === 'app'
      ? 28
      : source.layout === 'webapp'
        ? 34
        : source.layout === 'poster' || source.layout === 'typography'
          ? 96
          : source.layout === 'landing' || source.layout === 'gradient'
            ? 64
            : source.layout === 'card'
              ? 52
              : source.layout === 'mobile'
                ? 44
                : 38
  return {
    id: uid(),
    name: pair(source.name || (locale === 'zh-CN' ? '参考图风格' : 'Reference style')),
    layout: source.layout ?? plan.layout,
    palette,
    displaySize,
    bodySize: 16,
    weight: 600,
    keywords: source.keywords?.length ? source.keywords.slice(0, 8) : ['reference style'],
    prompt: pair(source.prompt || ''),
    summary: pair(source.summary || ''),
    typography: pair(source.typography || ''),
    spacing: pair(source.spacing || ''),
    motifs: source.motifs?.slice(0, 6) ?? [],
    generated: true,
  }
}

export function generateFromPlan(plan: AiDesignPlan, input: GenerateInput): GenerateResult {
  const { locale, attachments = [] } = input
  const generatedSkill = skillFromPlan(plan, locale)
  const skill = input.skill ?? generatedSkill
  const layout = plan.layout
  const image = attachments.find((a) => a.kind === 'image' && a.dataUrl)?.dataUrl
  const artboard: Artboard = {
    w: clamp(Math.round(Number(plan.width) || 1080), 320, 2400),
    h: clamp(Math.round(Number(plan.height) || 1350), 320, 2400),
  }
  const palette = input.skill?.palette ?? planPalette(plan, skill)
  const intent: DesignIntent = {
    layout,
    title: (plan.title || '').slice(0, 90) || (locale === 'zh-CN' ? '未命名设计' : 'Untitled design'),
    subtitle: (plan.subtitle || '').slice(0, 160),
    label: (plan.label || '').slice(0, 40),
    cta: (plan.cta || '').slice(0, 32),
    meta: (plan.meta || '').slice(0, 60),
    image,
    palette,
    paletteKey: 'ai',
    seed: Math.floor(Math.random() * 1_000_000_000),
    density: clamp(Number(plan.density) || 0.6, 0, 1),
    titleScale: clamp(Number(plan.titleScale) || 1, 0.7, 1.35),
    blueprint: plan.blueprint,
    skillName: skill?.name,
    skillPrompt: skill?.prompt,
  }
  const elements = buildElements(layout, intent, artboard, locale)
  const styleName = t(locale, `ai.style.${layout}` as DictKey)
  const design: AiDesign = {
    id: uid(),
    name: intent.title.replace(/\n/g, ' ').slice(0, 28),
    elements,
    artboard,
    palette: paletteHexes(palette),
    intent,
    skillName: skill?.name,
    summary: designSummary(styleName, intent, locale),
  }
  const allowed = new Set([
    'ai.suggest.simpler',
    'ai.suggest.darker',
    'ai.suggest.palette',
    'ai.suggest.cta',
    'ai.suggest.bigger',
    'ai.suggest.smaller',
    'ai.suggest.layout',
    'ai.suggest.variation',
  ])
  const suggestions = (plan.suggestions ?? []).filter((key) => allowed.has(key))
  return {
    design,
    reply: (plan.reply || '').slice(0, 320) || t(locale, 'ai.replyDefault', {
      style: styleName,
      w: artboard.w,
      h: artboard.h,
    }),
    suggestions:
      suggestions.length >= 2
        ? suggestions.slice(0, 4)
        : ['ai.suggest.simpler', 'ai.suggest.palette', 'ai.suggest.darker', 'ai.suggest.cta'],
    skill,
  }
}

function localImageSkill(
  layout: StyleLayout,
  palette: StylePalette,
  locale: Locale,
): StyleSkill {
  const zh = locale === 'zh-CN'
  const pair = (value: string) => ({ 'zh-CN': value, 'en-US': value })
  const styleName = t(locale, `ai.style.${layout}` as DictKey)
  const colors = paletteHexes(palette).join(' / ')
  return {
    id: uid(),
    name: pair(zh ? `${styleName} · 图片风格` : `${styleName} · Image style`),
    layout,
    palette,
    displaySize: layout === 'poster' ? 96 : layout === 'landing' ? 64 : 44,
    bodySize: 16,
    weight: 600,
    keywords: zh
      ? [styleName, '图片配色', '本地提炼']
      : [styleName, 'image palette', 'local extraction'],
    prompt: pair(
      zh
        ? `沿用参考图的版式方向、字号层级和配色 ${colors}，保持统一的留白与圆角。`
        : `Reuse the reference layout direction, type scale and palette ${colors}, with consistent whitespace and radii.`,
    ),
    summary: pair(
      zh
        ? '本地引擎从图片中提炼了版式方向与配色。配置 Kimi 后会进一步分析字体、间距和视觉母题。'
        : 'The local engine extracted layout direction and palette. With Kimi configured it also analyzes type, spacing and motifs.',
    ),
    typography: pair(
      zh
        ? '大标题与正文拉开字阶，正文保持舒展行距。'
        : 'Clear display/body scale contrast with comfortable body line height.',
    ),
    spacing: pair(
      zh ? '统一外边距与卡片内边距，中等圆角。' : 'Consistent outer and card padding, medium radii.',
    ),
    motifs: zh
      ? ['统一圆角', '清晰层级', '参考图配色']
      : ['consistent radii', 'clear hierarchy', 'reference palette'],
    generated: true,
    local: true,
  }
}

interface DomainCopy {
  zh: string[]
  en: string[]
  metaZh?: string[]
  metaEn?: string[]
}

const DOMAINS: Array<{ re: RegExp; cards: DomainCopy; rows: DomainCopy }> = [
  {
    re: /音乐|歌|音频|播客|music|song|audio|podcast/i,
    cards: {
      zh: ['晨间专注', '城市漫步', '深度睡眠', '午后咖啡'],
      en: ['Morning focus', 'City walk', 'Deep sleep', 'Afternoon coffee'],
      metaZh: ['25 分钟 · 轻音乐', '15 分钟 · 环境声', '30 分钟 · 白噪音', '20 分钟 · 爵士'],
      metaEn: ['25 min · soft piano', '15 min · ambient', '30 min · white noise', '20 min · jazz'],
    },
    rows: {
      zh: ['雨夜书桌', '海边清晨', '山间木屋'],
      en: ['Rainy desk', 'Morning shore', 'Cabin in the hills'],
      metaZh: ['★ 4.8', '★ 4.6', '★ 4.9'],
      metaEn: ['★ 4.8', '★ 4.6', '★ 4.9'],
    },
  },
  {
    re: /健身|运动|训练|跑步|瑜伽|fitness|workout|run|yoga|gym/i,
    cards: {
      zh: ['晨间拉伸', '力量训练', '核心 15 分钟', '睡前放松'],
      en: ['Morning stretch', 'Strength', 'Core 15', 'Wind down'],
      metaZh: ['10 分钟 · 初级', '35 分钟 · 中级', '15 分钟 · 中级', '8 分钟 · 恢复'],
      metaEn: ['10 min · easy', '35 min · medium', '15 min · medium', '8 min · recovery'],
    },
    rows: {
      zh: ['今日训练', '步数目标', '心率区间'],
      en: ['Today workout', 'Step goal', 'Heart rate'],
      metaZh: ['24 分钟', '8,420 步', '72 bpm'],
      metaEn: ['24 min', '8,420 steps', '72 bpm'],
    },
  },
  {
    re: /银行|钱包|记账|金融|理财|支付|bank|wallet|finance|money|payment|budget/i,
    cards: {
      zh: ['日常账户', '储蓄目标', '本月支出', '投资组合'],
      en: ['Everyday', 'Savings goal', 'Monthly spend', 'Portfolio'],
      metaZh: ['¥ 12,840', '完成 68%', '¥ 4,260', '+3.2%'],
      metaEn: ['$12,840', '68% funded', '$4,260', '+3.2%'],
    },
    rows: {
      zh: ['咖啡实验室', '城市超市', '地铁通勤', '设计订阅'],
      en: ['Coffee lab', 'City market', 'Metro pass', 'Design subscription'],
      metaZh: ['今天 · -¥32', '昨天 · -¥186', '周一 · -¥6', '上周 · -¥68'],
      metaEn: ['Today · -$4', 'Yesterday · -$26', 'Mon · -$1', 'Last week · -$10'],
    },
  },
  {
    re: /旅行|出行|酒店|机票|目的地|travel|trip|hotel|flight|destination/i,
    cards: {
      zh: ['京都', '里斯本', '清迈', '哥本哈根'],
      en: ['Kyoto', 'Lisbon', 'Chiang Mai', 'Copenhagen'],
      metaZh: ['4 天 · 秋季', '5 天 · 海岸', '6 天 · 慢旅行', '3 天 · 设计周'],
      metaEn: ['4 days · autumn', '5 days · coast', '6 days · slow', '3 days · design week'],
    },
    rows: {
      zh: ['京都 · 东山', '里斯本 · 阿尔法玛', '清迈 · 古城'],
      en: ['Kyoto · Higashiyama', 'Lisbon · Alfama', 'Chiang Mai · Old City'],
      metaZh: ['4.9', '4.7', '4.8'],
      metaEn: ['4.9', '4.7', '4.8'],
    },
  },
  {
    re: /餐饮|餐厅|咖啡|外卖|食谱|food|restaurant|cafe|coffee|recipe|delivery/i,
    cards: {
      zh: ['手冲咖啡', '季节沙拉', '慢烤鸡', '柠檬挞'],
      en: ['Pour over', 'Seasonal salad', 'Slow roast chicken', 'Lemon tart'],
      metaZh: ['15 分钟', '10 分钟', '45 分钟', '30 分钟'],
      metaEn: ['15 min', '10 min', '45 min', '30 min'],
    },
    rows: {
      zh: ['今日订单', '常点餐品', '收藏食谱'],
      en: ['Today order', 'Favourites', 'Saved recipes'],
      metaZh: ['¥ 86 · 已送达', '12 次', '8 个'],
      metaEn: ['$18 · delivered', '12 orders', '8 saved'],
    },
  },
  {
    re: /购物|商城|电商|商品|shop|store|ecommerce|product|cart/i,
    cards: {
      zh: ['亚麻衬衫', '陶土台灯', '羊毛围巾', '帆布托特包'],
      en: ['Linen shirt', 'Clay lamp', 'Wool scarf', 'Canvas tote'],
      metaZh: ['¥ 428', '¥ 690', '¥ 328', '¥ 198'],
      metaEn: ['$64', '$98', '$48', ' $32'],
    },
    rows: {
      zh: ['待付款', '运输中', '已完成'],
      en: ['To pay', 'In transit', 'Delivered'],
      metaZh: ['2 件', '1 件 · 明天到达', '3 件'],
      metaEn: ['2 items', '1 item · tomorrow', '3 items'],
    },
  },
  {
    re: /聊天|消息|社交|好友|chat|message|social|friend|inbox/i,
    cards: {
      zh: ['设计小组', '产品同步', '周末计划', '家人'],
      en: ['Design crew', 'Product sync', 'Weekend plan', 'Family'],
      metaZh: ['3 条新消息', '2 条新消息', '昨天', '周日'],
      metaEn: ['3 new', '2 new', 'Yesterday', 'Sunday'],
    },
    rows: {
      zh: ['林可：新版原型已上传', '周远：会议改到 3 点', '陈一：图片收到了'],
      en: ['Lin Ke: new prototype is up', 'Zhou Yuan: moved to 3pm', 'Chen Yi: got the images'],
      metaZh: ['12 分钟前', '1 小时前', '昨天'],
      metaEn: ['12 min ago', '1 hour ago', 'Yesterday'],
    },
  },
  {
    re: /任务|项目|效率|待办|工作|task|project|todo|productivity|work/i,
    cards: {
      zh: ['移动端改版', '支付流程', '增长实验', '设计系统'],
      en: ['Mobile redesign', 'Checkout flow', 'Growth experiment', 'Design system'],
      metaZh: ['今天到期', '评审中', '进行中', '下周'],
      metaEn: ['Due today', 'In review', 'In progress', 'Next week'],
    },
    rows: {
      zh: ['设计评审', '整理发布说明', '更新组件库'],
      en: ['Design review', 'Send launch notes', 'Update component library'],
      metaZh: ['10:30', '9:00', '明天'],
      metaEn: ['10:30', '9:00', 'Tomorrow'],
    },
  },
]

function domainFor(prompt: string) {
  return DOMAINS.find((domain) => domain.re.test(prompt))
}

const DOMAIN_TITLES: Array<[string, string]> = [
  ['今天听什么', 'What to play'],
  ['今天的训练', "Today's training"],
  ['财务一览', 'Your money at a glance'],
  ['发现下一站', 'Find your next stop'],
  ['今天吃什么', 'What to eat'],
  ['为你精选', 'Picked for you'],
  ['保持联系', 'Stay in touch'],
  ['今天要做的', "Today's work"],
]

const DOMAIN_APPS: Array<[string, string]> = [
  ['潮汐', 'Tide'],
  ['脉冲', 'Pulse'],
  ['账本', 'Ledger'],
  ['漫游', 'Roam'],
  ['餐桌', 'Table'],
  ['集市', 'Market'],
  ['连线', 'Relay'],
  ['轨道', 'Orbit'],
]

const DOMAIN_SUBTITLES: Array<[string, string]> = [
  ['找到适合此刻的声音。', 'Find the right sound for right now.'],
  ['今天也动一动，保持节奏。', 'Move a little today, keep the rhythm.'],
  ['让每一笔都清楚。', 'Everything in one place.'],
  ['值得绕路的地方。', 'Places worth the detour.'],
  ['附近的好味道。', 'Good food, close by.'],
  ['为你挑的新品。', 'New arrivals picked for you.'],
  ['继续聊聊。', 'Keep the conversation going.'],
  ['把今天安排清楚。', 'A clear plan for today.'],
]

const DOMAIN_CTAS: Array<[string, string]> = [
  ['开始收听', 'Start listening'],
  ['开始训练', 'Start workout'],
  ['查看报告', 'View report'],
  ['开始探索', 'Start exploring'],
  ['立即下单', 'Order now'],
  ['去逛逛', 'Shop now'],
  ['发消息', 'New message'],
  ['添加任务', 'Add task'],
]

const DOMAIN_LIST_TITLES: Array<[string, string]> = [
  ['继续收听', 'Continue listening'],
  ['今日计划', "Today's plan"],
  ['最近交易', 'Recent activity'],
  ['附近地点', 'Nearby places'],
  ['最近订单', 'Recent orders'],
  ['订单', 'Orders'],
  ['最近消息', 'Recent messages'],
  ['今日待办', "Today's tasks"],
]

function localBlueprint(
  layout: StyleLayout,
  copy: Copy,
  locale: Locale,
  prompt: string,
): PageBlueprint | undefined {
  if (layout !== 'app' && layout !== 'webapp') return undefined
  const zh = locale === 'zh-CN'
  const domain = domainFor(prompt)
  const domainIndex = domain ? DOMAINS.indexOf(domain) : -1
  const appScreens: Array<[string, string]> = [
    ['今日', 'Today'],
    ['训练', 'Training'],
    ['钱包', 'Wallet'],
    ['探索', 'Explore'],
    ['发现', 'Discover'],
    ['商店', 'Shop'],
    ['消息', 'Inbox'],
    ['今日', 'Today'],
  ]
  const webScreens: Array<[string, string]> = [
    ['概览', 'Overview'],
    ['训练计划', 'Training'],
    ['财务概览', 'Finance'],
    ['行程', 'Trips'],
    ['订单', 'Orders'],
    ['订单', 'Orders'],
    ['消息', 'Inbox'],
    ['概览', 'Overview'],
  ]
  const screenPair: [string, string] | undefined =
    domainIndex >= 0 ? (layout === 'webapp' ? webScreens : appScreens)[domainIndex] : undefined
  const screen =
    screenPair?.[zh ? 0 : 1] ??
    (layout === 'webapp' ? (zh ? '概览' : 'Overview') : zh ? '首页' : 'Home')
  const appName =
    (domainIndex >= 0 ? DOMAIN_APPS[domainIndex]?.[zh ? 0 : 1] : undefined) ??
    copy.label ??
    (zh ? '潮汐' : 'Tide')
  const heroSubtitle =
    (domainIndex >= 0 ? DOMAIN_SUBTITLES[domainIndex]?.[zh ? 0 : 1] : undefined) ?? copy.subtitle
  const heroCta =
    (domainIndex >= 0 ? DOMAIN_CTAS[domainIndex]?.[zh ? 0 : 1] : undefined) ?? copy.cta
  const listTitle =
    (domainIndex >= 0 ? DOMAIN_LIST_TITLES[domainIndex]?.[zh ? 0 : 1] : undefined) ??
    (zh ? '继续' : 'Continue')
  const cards = domain?.cards[zh ? 'zh' : 'en'] ?? (zh ? ['今日精选', '为你推荐', '继续浏览', '附近'] : ['Daily picks', 'For you', 'Continue', 'Nearby'])
  const cardMeta = domain?.cards[zh ? 'metaZh' : 'metaEn'] ?? (zh ? ['12 项', '8 项', '5 项', '3 项'] : ['12 items', '8 items', '5 items', '3 items'])
  const rows = domain?.rows[zh ? 'zh' : 'en'] ?? (zh ? ['第一项', '第二项', '第三项'] : ['First item', 'Second item', 'Third item'])
  const rowMeta = domain?.rows[zh ? 'metaZh' : 'metaEn'] ?? (zh ? ['今天', '昨天', '上周'] : ['Today', 'Yesterday', 'Last week'])
  const toItems = (labels: string[], metas: string[]) =>
    labels.map((title, i) => ({ title, subtitle: '', meta: metas[i] ?? '', value: '', tag: '' }))

  if (layout === 'webapp') {
    return {
      kind: 'webapp',
      appName,
      screen,
      nav: zh ? ['概览', '项目', '客户', '报告', '设置'] : ['Overview', 'Projects', 'Customers', 'Reports', 'Settings'],
      actions: [copy.cta || (zh ? '新建项目' : 'New project'), zh ? '导出' : 'Export'],
      sections: [
        { type: 'hero', title: zh ? '本周概览' : 'This week', subtitle: heroSubtitle, cta: '', items: [] },
        {
          type: 'stats',
          title: zh ? '关键指标' : 'Key metrics',
          items: zh
            ? [
                { title: '本月收入', subtitle: '', meta: '', value: '¥128,400', tag: '+12%' },
                { title: '活跃用户', subtitle: '', meta: '', value: '8,240', tag: '+6%' },
                { title: '转化率', subtitle: '', meta: '', value: '4.8%', tag: '+0.4%' },
                { title: '平均时长', subtitle: '', meta: '', value: '6m 24s', tag: '+18s' },
              ]
            : [
                { title: 'Revenue', subtitle: '', meta: '', value: '$128,400', tag: '+12%' },
                { title: 'Active users', subtitle: '', meta: '', value: '8,240', tag: '+6%' },
                { title: 'Conversion', subtitle: '', meta: '', value: '4.8%', tag: '+0.4%' },
                { title: 'Avg. session', subtitle: '', meta: '', value: '6m 24s', tag: '+18s' },
              ],
        },
        { type: 'chart', title: zh ? '每周活跃度' : 'Weekly activity', items: [] },
        {
          type: 'table',
          title: zh ? '最近项目' : 'Recent projects',
          cta: zh ? '查看全部' : 'View all',
          columns: zh ? ['项目', '负责人', '状态', '更新'] : ['Project', 'Owner', 'Status', 'Updated'],
          items: rows.map((title, i) => ({
            title,
            subtitle: zh ? ['林可', '周远', '陈一', '苏禾'][i] ?? '—' : ['Lin Ke', 'Zhou Yuan', 'Chen Yi', 'Su He'][i] ?? '—',
            meta: rowMeta[i] ?? '',
            value: zh ? ['进行中', '评审中', '已完成', '进行中'][i] ?? '进行中' : ['In progress', 'In review', 'Done', 'In progress'][i] ?? 'In progress',
            tag: '',
          })),
        },
        {
          type: 'list',
          title: zh ? '最新动态' : 'Latest activity',
          items: rows.map((title, i) => ({
            title,
            subtitle: '',
            meta: rowMeta[i] ?? '',
            value: '',
            tag: '',
          })),
        },
      ],
    }
  }

  return {
    kind: 'app',
    appName,
    screen,
    nav: zh ? ['首页', '发现', '收藏', '我的'] : ['Home', 'Discover', 'Saved', 'Profile'],
    actions: [copy.cta || (zh ? '添加' : 'Add')],
    sections: [
      { type: 'hero', title: zh ? '早上好，林然' : 'Good morning, Lin', subtitle: heroSubtitle, cta: heroCta, items: [] },
      {
        type: 'chips',
        title: '',
        items: (zh ? ['全部', '关注', '附近', '新上架'] : ['All', 'Following', 'Nearby', 'New']).map((title) => ({
          title,
          subtitle: '',
          meta: '',
          value: '',
          tag: '',
        })),
      },
      {
        type: 'cards',
        title: zh ? '为你推荐' : 'For you',
        cta: zh ? '查看全部' : 'See all',
        items: cards.map((title, i) => ({
          title,
          subtitle: cardMeta[i] ?? '',
          meta: '',
          value: '',
          tag: i === 0 ? (zh ? '热门' : 'Popular') : '',
        })),
      },
      {
        type: 'list',
        title: listTitle,
        items: toItems(rows, rowMeta),
      },
    ],
  }
}

export function generateDesign(input: GenerateInput): GenerateResult {
  const { prompt, locale, attachments = [], skill } = input
  const previous = input.previous ?? null
  const normalized = prompt.trim()

  const jsonAttachment = attachments.find((a) => a.kind === 'json' && a.elements?.length)
  if (jsonAttachment) {
    const elements = (jsonAttachment.elements ?? []).map((el) => ({ ...el }))
    const artboard = jsonAttachment.artboard ?? { w: 1280, h: 800 }
    const palette = paletteHexes(paletteFromElements(elements))
    return {
      design: {
        id: uid(),
        name: stripExtension(jsonAttachment.name),
        elements,
        artboard,
        palette,
        summary: locale === 'zh-CN' ? '来自设计文件' : 'From design file',
      },
      reply: t(locale, 'ai.replyJson', {
        name: stripExtension(jsonAttachment.name),
        n: elements.length,
      }),
      suggestions: ['ai.suggest.palette', 'ai.suggest.simpler', 'ai.suggest.bigger'],
    }
  }

  const hasFreshAttachment = attachments.some(
    (a) => a.kind === 'image' || a.kind === 'text',
  )
  if (previous?.intent && !skill && !hasFreshAttachment) {
    const refined = refineDesign(previous, normalized, locale)
    if (refined) return refined
  }

  const layout =
    explicitLayout(normalized) ??
    (skill ? (/网页|桌面|后台|管理系统|web|desktop|PC/i.test(normalized) ? 'webapp' : 'app') : undefined) ??
    (attachments.some((a) => a.kind === 'image') ? imageLayout(attachments) : 'poster')
  const requestedBoard = ratioArtboard(normalized)
  const artboard = requestedBoard ?? baseArtboard(layout)
  const imageAttachment = attachments.find((a) => a.kind === 'image' && a.dataUrl)
  const textAttachment = attachments.find((a) => a.kind === 'text' && a.text?.trim())
  const paletteKey = detectPaletteKey(normalized)
  const hex = detectHex(normalized)
  let palette = skill?.palette ?? getPalette(paletteKey ?? DEFAULT_LAYOUT_PALETTE[layout])
  if (paletteKey) palette = getPalette(paletteKey)
  if (imageAttachment?.palette?.length && !paletteKey && !hex && !skill) {
    const colors = imageAttachment.palette
    palette = paletteFromAnalysis(
      colors,
      luminance(colors[0] ?? '#888888'),
      colors.reduce((sum, c) => sum + saturation(c), 0) / Math.max(1, colors.length),
    )
  }
  if (hex) {
    palette = {
      ...palette,
      accent: hex,
      accent2: mix(hex, '#FFFFFF', 0.45),
      dark: luminance(palette.bg) < 0.5,
    }
  }
  const generatedSkill =
    imageAttachment && !skill ? localImageSkill(layout, palette, locale) : undefined
  const activeSkill = skill ?? generatedSkill
  const copy = deriveCopy(normalized, locale, layout, attachments, input.autoPrompt === true)
  const seed = Math.floor(Math.random() * 1_000_000_000)
  const titleScale = isBigger(normalized) ? 1.18 : isSmaller(normalized) ? 0.86 : 1
  const density = /丰富|花哨|更多装饰|bold|rich|playful/i.test(normalized) ? 1 : 0.6
  const intent: DesignIntent = {
    layout,
    title: copy.title,
    subtitle: copy.subtitle,
    label: copy.label,
    cta: copy.cta,
    meta: copy.meta,
    image: imageAttachment?.dataUrl,
    palette,
    paletteKey: paletteKey ?? (skill ? 'skill' : imageAttachment?.palette?.length ? 'custom' : DEFAULT_LAYOUT_PALETTE[layout]),
    seed,
    density,
    titleScale,
    blueprint: localBlueprint(layout, copy, locale, normalized),
    skillName: activeSkill?.name,
    skillPrompt: activeSkill?.prompt,
  }
  let elements = buildElements(layout, intent, artboard, locale)
  if (/加.*按钮|按钮|button|cta/i.test(normalized)) {
    elements = appendCta(elements, artboard, intent, locale)
  }
  if (/极简|简洁|简约|minimal|simple/i.test(normalized)) {
    elements = simplifyElements(elements)
  }
  const paletteSwatches = paletteHexes(palette)
  const styleName = t(locale, `ai.style.${layout}` as DictKey)
  const design: AiDesign = {
    id: uid(),
    name: copy.title.replace(/\n/g, ' ').slice(0, 28),
    elements,
    artboard,
    palette: paletteSwatches,
    intent,
    skillName: activeSkill?.name,
    summary: designSummary(styleName, intent, locale),
  }
  let reply: string
  if (skill) {
    reply = t(locale, 'ai.skillReply', { name: skill.name[locale] })
  } else if (generatedSkill) {
    const colors = (imageAttachment?.palette ?? paletteSwatches).slice(0, 3).join(' / ')
    reply = t(locale, 'ai.replyImageSkill', { colors })
  } else if (imageAttachment) {
    const colors = (imageAttachment.palette ?? paletteSwatches)
      .slice(0, 3)
      .join(' / ')
    reply = t(locale, 'ai.replyImage', { colors })
  } else if (textAttachment) {
    reply = t(locale, 'ai.replyText')
  } else {
    reply = t(locale, 'ai.replyDefault', { style: styleName, w: artboard.w, h: artboard.h })
  }
  return {
    design,
    reply,
    suggestions: ['ai.suggest.simpler', 'ai.suggest.palette', 'ai.suggest.darker', 'ai.suggest.cta'],
    skill: activeSkill,
  }
}

function imageLayout(attachments: AiAttachment[]): StyleLayout {
  const image = attachments.find((a) => a.kind === 'image')
  const w = image?.width ?? 800
  const h = image?.height ?? 800
  const ratio = w / h
  if (ratio > 1.25) return 'landing'
  if (ratio < 0.8) return 'poster'
  return 'card'
}

function deriveCopy(
  prompt: string,
  locale: Locale,
  layout: StyleLayout,
  attachments: AiAttachment[],
  autoPrompt: boolean,
): Copy {
  const base = DEFAULT_COPY[layout][locale === 'zh-CN' ? 'zh' : 'en']
  const textAttachment = attachments.find((a) => a.kind === 'text' && a.text?.trim())
  let title = base.title
  let subtitle = base.subtitle
  if (textAttachment?.text) {
    const lines = textAttachment.text
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines[0]) title = lines[0].slice(0, 60)
    if (lines.slice(1).join(' ')) subtitle = lines.slice(1).join(' ').slice(0, 140)
  } else if (!autoPrompt) {
    const quoted = prompt.match(QUOTED)?.[1]?.trim()
    const labelled = prompt.match(/(?:标题|文案|headline|title)\s*[:：是]\s*([^\n。！？!?]{2,48})/i)?.[1]?.trim()
    const topic = cleanTopic(prompt, locale)
    if (quoted) title = quoted
    else if (labelled) title = labelled
    else if (topic) title = topic
    if ((layout === 'app' || layout === 'webapp') && !quoted && !labelled) {
      const domain = domainFor(prompt)
      const index = domain ? DOMAINS.indexOf(domain) : -1
      const preset = index >= 0 ? DOMAIN_TITLES[index] : undefined
      if (preset) title = preset[locale === 'zh-CN' ? 0 : 1]
    }
  }
  return { ...base, title, subtitle }
}

function isBigger(prompt: string) {
  return /更大|大一点|放大|bigger|larger/i.test(prompt)
}

function isSmaller(prompt: string) {
  return /更小|小一点|缩小|smaller/i.test(prompt)
}

function appendCta(
  elements: Element[],
  artboard: Artboard,
  intent: DesignIntent,
  locale: Locale,
): Element[] {
  if (elements.some((e) => e.name === 'CTA')) return elements
  const ctx: BuildCtxFull = {
    w: artboard.w,
    h: artboard.h,
    p: intent.palette,
    copy: {
      title: intent.title,
      subtitle: intent.subtitle,
      label: intent.label,
      cta: intent.cta,
      meta: intent.meta,
    },
    rng: mulberry32(intent.seed + 7),
    density: intent.density,
    titleScale: intent.titleScale ?? 1,
    image: intent.image,
    growth: '↗ 24%',
    statLabels: locale === 'zh-CN' ? ['收入', '活跃用户'] : ['REVENUE', 'ACTIVE USERS'],
    statValues: ['$48,210', '12,840'],
    chartLabel: locale === 'zh-CN' ? '每周活跃度' : 'Weekly activity',
    navLabels: locale === 'zh-CN' ? ['概览', '报告', '客户', '设置'] : ['Overview', 'Reports', 'Customers', 'Settings'],
    mobileGreeting: '',
    mobileHeading: '',
    mobileDate: '',
    tasks: [],
    localeQuote: locale === 'zh-CN' ? ['「', '」'] : ['“', '”'],
  }
  const next = [...elements]
  const width = Math.max(140, artboard.w * 0.19)
  button(ctx, next, artboard.w * 0.065, artboard.h * 0.82, width, intent.cta)
  return next
}

function simplifyElements(elements: Element[]): Element[] {
  const drop = new Set(['Deco', 'Label', 'Meta', 'Meta rule'])
  return elements.filter((el) => !(el.name && drop.has(el.name)))
}

function removeCta(elements: Element[]): Element[] {
  return elements.filter((el) => el.name !== 'CTA' && el.name !== 'CTA label')
}

function cloneWithSeed(intent: DesignIntent, seed: number): DesignIntent {
  return { ...intent, seed }
}

function refineDesign(previous: AiDesign, prompt: string, locale: Locale): GenerateResult | null {
  const base = previous.intent
  if (!base) return null
  const lower = prompt.toLowerCase()
  if (!lower.trim()) return null
  const isRefine =
    /更|再|重新|换|改|变成|调整|调一下|调成|加个|加一个|加上|去掉|不要|删掉|放大|缩小|大一点|小一点|一点|这版|刚才|保持/.test(
      prompt,
    ) ||
    /\b(more|less|another|again|change|make it|add|remove|instead|bigger|smaller|darker|lighter|same but|redo|switch)\b/i.test(
      prompt,
    )
  if (!isRefine) return null

  let intent: DesignIntent = { ...base }
  let elements = previous.elements
  let change = 'variation'
  let action: 'regen' | 'simplify' | 'cta' | 'noCta' | 'variation' = 'variation'

  const requestRemoveCta = /去掉.*按钮|不要按钮|移除按钮|remove.*button|no button/i.test(prompt)
  const requestCta = !requestRemoveCta && /加.*按钮|按钮|button|cta/i.test(prompt)
  const newLayout = explicitLayout(prompt)
  const newBoard = ratioArtboard(prompt)
  const paletteKey = detectPaletteKey(prompt)
  const hex = detectHex(prompt)

  if (requestRemoveCta) {
    action = 'noCta'
    change = 'noCta'
  } else if (requestCta) {
    action = 'cta'
    change = 'cta'
  } else if (/更简洁|简洁|简单|精简|minimal|simpler|less/i.test(prompt)) {
    action = 'simplify'
    change = 'simpler'
  } else if (isDarkRequest(prompt)) {
    action = 'regen'
    change = 'darker'
    intent.paletteKey = 'midnight'
    intent.palette = getPalette('midnight')
  } else if (isLightRequest(prompt)) {
    action = 'regen'
    change = 'lighter'
    intent.paletteKey = 'mono'
    intent.palette = getPalette('mono')
  } else if (paletteKey || hex || /换.*配色|配色|换个颜色|palette|color/i.test(prompt)) {
    action = 'regen'
    change = 'palette'
    intent.paletteKey = hex ? 'custom' : paletteKey ?? rotatedPaletteKey(base.paletteKey, base.seed)
    intent.palette = hex
      ? { ...base.palette, accent: hex, accent2: mix(hex, '#FFFFFF', 0.45) }
      : getPalette(intent.paletteKey)
  } else if (newLayout) {
    action = 'regen'
    change = 'layout'
    intent.layout = newLayout
  } else if (newBoard) {
    action = 'regen'
    change = 'layout'
  } else if (isBigger(prompt)) {
    action = 'regen'
    change = 'bigger'
    intent.titleScale = clamp((base.titleScale ?? 1) * 1.18, 0.6, 2)
  } else if (isSmaller(prompt)) {
    action = 'regen'
    change = 'smaller'
    intent.titleScale = clamp((base.titleScale ?? 1) * 0.84, 0.5, 2)
  } else {
    action = 'regen'
    change = 'variation'
    intent = cloneWithSeed(base, base.seed + 17 + Math.floor(Math.random() * 50))
  }

  if (change === 'darker' || change === 'lighter' || change === 'palette' || change === 'layout') {
    intent.skillName = undefined
    intent.skillPrompt = undefined
  }

  const artboard = newBoard ?? previous.artboard
  if (action === 'regen') {
    elements = buildElements(intent.layout, intent, artboard, locale)
  } else if (action === 'simplify') {
    elements = simplifyElements(elements)
  } else if (action === 'cta') {
    elements = appendCta(elements, artboard, intent, locale)
  } else if (action === 'noCta') {
    elements = removeCta(elements)
  }

  const styleName = t(locale, `ai.style.${intent.layout}` as DictKey)
  const design: AiDesign = {
    id: uid(),
    name: intent.title.replace(/\n/g, ' ').slice(0, 28),
    elements,
    artboard,
    palette: paletteHexes(intent.palette),
    intent,
    skillName: intent.skillName,
    summary: designSummary(styleName, intent, locale),
  }
  let reply: string
  if (change === 'variation') reply = t(locale, 'ai.replyVariation')
  else if (change === 'layout') {
    reply = newLayout
      ? t(locale, 'ai.replyLayout', { layout: styleName })
      : t(locale, 'ai.replyRefine', { change: t(locale, 'ai.change.layout') })
  } else if (change === 'cta') reply = t(locale, 'ai.replyCta')
  else if (change === 'noCta') reply = t(locale, 'ai.replyNoCta')
  else {
    reply = t(locale, 'ai.replyRefine', {
      change: t(locale, `ai.change.${change}` as DictKey),
    })
  }
  return {
    design,
    reply,
    suggestions: ['ai.suggest.simpler', 'ai.suggest.darker', 'ai.suggest.palette', 'ai.suggest.cta'],
  }
}

function paletteFromElements(elements: Element[]): StylePalette {
  const counts = new Map<string, number>()
  for (const el of elements) {
    const colors: string[] = []
    if (el.type === 'rect' || el.type === 'ellipse') colors.push(el.fill)
    if (el.type === 'text') colors.push(el.color)
    for (const color of colors) {
      if (!/^#[0-9a-fA-F]{6}$/.test(color)) continue
      counts.set(color.toUpperCase(), (counts.get(color.toUpperCase()) ?? 0) + 1)
    }
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c)
  const brightest = [...sorted].sort((a, b) => luminance(b) - luminance(a))[0]
  const darkest = [...sorted].sort((a, b) => luminance(a) - luminance(b))[0]
  const base = darkest ?? '#F5F1E8'
  const dark = luminance(base) < 0.5
  const accent =
    [...sorted].sort((a, b) => saturation(b) - saturation(a))[0] ?? '#3D5AFE'
  return {
    bg: base,
    bg2: brightest && luminance(brightest) > luminance(base) ? brightest : mix(base, accent, 0.12),
    accent,
    accent2: sorted.find((c) => c !== accent && c !== base) ?? mix(accent, '#FFFFFF', 0.4),
    fg: readableOn(base),
    muted: mix(readableOn(base), base, 0.45),
    panel: dark ? mix(base, '#FFFFFF', 0.08) : '#FFFFFF',
    dark,
  }
}

function stripExtension(name: string): string {
  return name.replace(/\.[a-z0-9]+$/i, '')
}

export function suitePages(first: AiDesign, pages: PageBlueprint[], locale: Locale) {
  const intent = first.intent
  const root = intent?.blueprint
  if (!intent || !root) return []
  const seen = new Set([root.screen])
  return pages.flatMap(page => {
    if (seen.has(page.screen)) return []
    seen.add(page.screen)
    const blueprint = { ...page, nav: root.nav, appName: root.appName, kind: root.kind }
    const next = { ...intent, blueprint, title: page.screen, cta: page.actions[0] || '' }
    return [{ ...first, id: uid(), name: page.screen, intent: next,
      summary: page.sections.map(s => s.title).filter(Boolean).join(' · '),
      elements: buildElements(next.layout, next, first.artboard, locale) }]
  })
}
