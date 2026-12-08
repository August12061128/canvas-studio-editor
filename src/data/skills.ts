import type {
  Element,
  Inspiration,
  LocalizedText,
  StyleLayout,
  StylePalette,
  StyleSkill,
  TemplateCategory,
  TemplateDef,
  TextElement,
} from '../types'
import { templates } from './templates'
import { inspirations } from './inspirations'
import { luminance, mix, readableOn, saturation } from '../ai/color'

export interface SkillEntry {
  id: string
  title: LocalizedText
  thumbUrl: string
  category: TemplateCategory
  tags: string[]
  skill: StyleSkill
  origin: 'template' | 'inspiration'
}

const LAYOUT_LABEL: Record<StyleLayout, LocalizedText> = {
  app: { 'zh-CN': 'App 界面', 'en-US': 'App screen' },
  webapp: { 'zh-CN': '网页应用', 'en-US': 'Web app' },
  mobile: { 'zh-CN': '移动界面', 'en-US': 'Mobile UI' },
  dashboard: { 'zh-CN': '数据面板', 'en-US': 'Dashboard' },
  landing: { 'zh-CN': '落地页', 'en-US': 'Landing page' },
  poster: { 'zh-CN': '海报', 'en-US': 'Poster' },
  card: { 'zh-CN': '卡片', 'en-US': 'Card' },
  social: { 'zh-CN': '社交动态', 'en-US': 'Social post' },
  typography: { 'zh-CN': '字体排版', 'en-US': 'Typographic' },
  gradient: { 'zh-CN': '渐变视觉', 'en-US': 'Gradient' },
}

const CATEGORY_LAYOUT: Record<TemplateCategory, StyleLayout> = {
  cover: 'gradient',
  poster: 'poster',
  social: 'social',
  auth: 'webapp',
  card: 'card',
  dashboard: 'webapp',
  mobile: 'app',
  ecommerce: 'webapp',
  banner: 'gradient',
}

const CATEGORY_TAGS: Record<TemplateCategory, string[]> = {
  cover: ['cover', 'brand', 'key visual'],
  poster: ['poster', 'editorial'],
  social: ['social', 'post', 'campaign'],
  auth: ['sign in', 'form', 'product'],
  card: ['card', 'quote'],
  dashboard: ['dashboard', 'data', 'web app'],
  mobile: ['app', 'mobile', 'ios'],
  ecommerce: ['shop', 'product', 'store'],
  banner: ['banner', 'gradient', 'promo'],
}

const HEX = /^#[0-9a-fA-F]{6}$/

function colorsOf(elements: Element[]): string[] {
  return elements
    .map((el) => (el.type === 'rect' || el.type === 'ellipse' ? el.fill : ''))
    .filter((color) => HEX.test(color))
    .map((color) => color.toUpperCase())
}

function countColors(values: string[]): Array<[string, number]> {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])
}

function median(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? 0
}

function templatePalette(tpl: TemplateDef): {
  palette: StylePalette
  displaySize: number
  bodySize: number
  weight: 400 | 500 | 600 | 700
  radius: number
  motifs: string[]
} {
  const els = tpl.elements
  const bgEl = els.find(
    (el) =>
      el.type === 'rect' &&
      el.x <= 2 &&
      el.y <= 2 &&
      el.w >= tpl.artboard.w * 0.9 &&
      el.h >= tpl.artboard.h * 0.9,
  )
  const fills = colorsOf(els)
  const bg = (bgEl && bgEl.type === 'rect' ? bgEl.fill : fills[0] ?? '#F8FAFC').toUpperCase()
  const dark = luminance(bg) < 0.5
  const accent =
    fills
      .filter((color) => color !== bg)
      .sort((a, b) => saturation(b) - saturation(a))[0] ?? mix(bg, '#2563EB', 0.5)
  const accent2 =
    fills.filter((color) => color !== bg && color !== accent).sort((a, b) => saturation(b) - saturation(a))[0] ??
    mix(accent, '#FFFFFF', 0.45)
  const textEls = els.filter((el): el is TextElement => el.type === 'text')
  const texts = textEls.map((el) => el.color).filter((color) => HEX.test(color))
  const largest = textEls
    .slice()
    .sort((a, b) => b.fontSize - a.fontSize)[0]
  const fg = largest?.color ?? readableOn(bg)
  const muted =
    countColors(texts).find(([color]) => color.toUpperCase() !== fg.toUpperCase())?.[0] ??
    mix(readableOn(bg), bg, 0.45)
  const panel =
    countColors(fills).find(([color]) => color !== bg && color !== accent && color !== accent2)?.[0] ??
    (dark ? mix(bg, '#FFFFFF', 0.08) : '#FFFFFF')
  const sizes = textEls.map((el) => el.fontSize).filter((size) => size > 0)
  const displaySize = Math.min(180, Math.max(24, Math.round(Math.max(...sizes, 32))))
  const bodyCandidates = sizes.filter((size) => size >= 11 && size <= displaySize * 0.55)
  const bodySize = Math.min(32, Math.max(11, Math.round(median(bodyCandidates) || 16)))
  const weight = (largest?.fontWeight ?? 600) as 400 | 500 | 600 | 700
  const radius = Math.round(
    median(
      els
        .filter((el) => el.type === 'rect' && el.radius > 0)
        .map((el) => (el.type === 'rect' ? el.radius : 0)),
    ),
  )
  const discs = els.filter((el) => el.type === 'ellipse').length
  const motifs: string[] = []
  if (radius >= 24) motifs.push('large rounded panels')
  else if (radius >= 10) motifs.push('medium radii')
  else motifs.push('crisp edges')
  if (discs >= 2) motifs.push('soft circular glows')
  if (dark) motifs.push('dark ground')
  else motifs.push('light ground')
  if (els.some((el) => el.type === 'rect' && el.stroke && el.strokeWidth > 0)) motifs.push('hairline outlines')
  motifs.push('single accent emphasis')

  return {
    palette: {
      bg,
      bg2: mix(bg, accent, dark ? 0.22 : 0.12),
      accent,
      accent2,
      fg,
      muted,
      panel,
      dark,
    },
    displaySize,
    bodySize,
    weight,
    radius,
    motifs,
  }
}

function pair(zh: string, en: string): LocalizedText {
  return { 'zh-CN': zh, 'en-US': en }
}

function templateSkill(tpl: TemplateDef): StyleSkill {
  const layout = CATEGORY_LAYOUT[tpl.category]
  const derived = templatePalette(tpl)
  const p = derived.palette
  const label = LAYOUT_LABEL[layout]
  return {
    id: tpl.id,
    name: pair(tpl.title['zh-CN'], tpl.title['en-US']),
    layout,
    palette: p,
    displaySize: derived.displaySize,
    bodySize: derived.bodySize,
    weight: derived.weight,
    keywords: [...CATEGORY_TAGS[tpl.category], layout],
    summary: pair(
      `${tpl.description['zh-CN']} 版式为${label['zh-CN']}，主色 ${p.accent}，背景 ${p.bg}，${p.dark ? '深色' : '浅色'}基调，圆角 ${derived.radius}px。`,
      `${tpl.description['en-US']} A ${label['en-US']} layout with accent ${p.accent} on a ${p.dark ? 'dark' : 'light'} ground, ${derived.radius}px radii.`,
    ),
    typography: pair(
      `展示字号 ${derived.displaySize}px、字重 ${derived.weight}；正文 ${derived.bodySize}px，字阶对比明确。`,
      `Display ${derived.displaySize}px at weight ${derived.weight}; body ${derived.bodySize}px with clear scale contrast.`,
    ),
    spacing: pair(
      `统一外边距与内边距，主要圆角 ${derived.radius}px，留白优先、层级清晰。`,
      `Consistent outer and inner spacing, ${derived.radius}px primary radii, whitespace first with clear hierarchy.`,
    ),
    motifs: derived.motifs,
    prompt: pair(
      `沿用「${tpl.title['zh-CN']}」的视觉系统：${label['zh-CN']}版式，主色 ${p.accent}、辅助色 ${p.accent2}、背景 ${p.bg} 到 ${p.bg2}、文字 ${p.fg}、次级文字 ${p.muted}、面板 ${p.panel}；展示字号 ${derived.displaySize}px，正文 ${derived.bodySize}px，圆角 ${derived.radius}px，保持${derived.motifs.join('、')}。`,
      `Reuse the visual system of "${tpl.title['en-US']}": a ${label['en-US']} layout with accent ${p.accent}, secondary ${p.accent2}, background ${p.bg} to ${p.bg2}, text ${p.fg}, muted ${p.muted}, panel ${p.panel}; display ${derived.displaySize}px, body ${derived.bodySize}px, ${derived.radius}px radii, keeping ${derived.motifs.join(', ')}.`,
    ),
  }
}

const LAYOUT_DEFAULTS: Record<StyleLayout, { typo: LocalizedText; spacing: LocalizedText; motifs: string[] }> = {
  app: {
    typo: pair('界面标题 22–28px 粗体，正文 12–14px，行高 1.45，字重层级克制。', 'Screen title 22–28px bold, body 12–14px, 1.45 line height, restrained weight steps.'),
    spacing: pair('20px 外边距、12px 卡片内边距、12–16px 圆角，触控目标不小于 44px。', '20px outer margin, 12px card padding, 12–16px radii, 44px minimum touch targets.'),
    motifs: ['bottom tab bar', 'rounded cards', 'status bar'],
  },
  webapp: {
    typo: pair('页面标题 30px、区块标题 13–15px，正文 12px；数据用等宽数字。', 'Page title 30px, section titles 13–15px, body 12px; tabular numerals for data.'),
    spacing: pair('侧栏 236px、40px 内容边距、16px 卡片间距、14–16px 圆角。', '236px sidebar, 40px content padding, 16px card gaps, 14–16px radii.'),
    motifs: ['persistent sidebar', 'top search bar', 'stat cards', 'data table'],
  },
  landing: {
    typo: pair('展示标题 56–72px、正文 16px，标题与正文形成强对比。', 'Display headline 56–72px, body 16px, strong display/body contrast.'),
    spacing: pair('宽裕的区块间距，主内容宽 1200px，按钮与卡片统一圆角。', 'Generous section spacing, 1200px content width, consistent radii on buttons and cards.'),
    motifs: ['hero split', 'primary CTA', 'browser frame'],
  },
  dashboard: {
    typo: pair('页面标题 28–34px，指标数值 24–30px，标签 10–12px 克制。', 'Page title 28–34px, metric values 24–30px, restrained 10–12px labels.'),
    spacing: pair('紧凑的 8px 间距节奏，卡片 14–16px 圆角，信息密度高。', 'Tight 8px rhythm, 14–16px card radii, high information density.'),
    motifs: ['dark sidebar', 'KPI cards', 'bar chart'],
  },
  mobile: {
    typo: pair('标题 34–46px，正文 13px，卡片标题 15px。', 'Heading 34–46px, body 13px, card titles 15px.'),
    spacing: pair('手机内边距 20px，卡片圆角 18–24px，柔和光晕。', '20px phone padding, 18–24px card radii, soft glows.'),
    motifs: ['phone frame', 'task cards', 'pill button'],
  },
  poster: {
    typo: pair('超大标题 96–128px，小号字距标签，正文 16–20px。', 'Oversized 96–128px headline, tracked small labels, 16–20px body.'),
    spacing: pair('大面积留白，细线分隔，边缘对齐严格。', 'Generous white space, hairline rules, strict edge alignment.'),
    motifs: ['oversized type', 'geometric disc', 'hairline rules'],
  },
  card: {
    typo: pair('语录 44–56px，署名 18px，说明 15px。', 'Quote 44–56px, name 18px, caption 15px.'),
    spacing: pair('居中大圆角面板，内边距宽裕，细节克制。', 'Centered large-radius panel, generous padding, restrained detail.'),
    motifs: ['centered panel', 'avatar', 'soft glows'],
  },
  social: {
    typo: pair('标题 30–36px，正文 14–16px，元信息 11px。', 'Headline 30–36px, body 14–16px, meta 11px.'),
    spacing: pair('卡片 24–28px 圆角，媒体区大块留白。', '24–28px card radii, large media block with breathing room.'),
    motifs: ['media block', 'avatar row', 'engagement meta'],
  },
  typography: {
    typo: pair('展示字母超大，样张标签字距拉开，正文 15px。', 'Giant display letter, tracked specimen labels, 15px body.'),
    spacing: pair('基线网格明确，细线分割，留白充足。', 'Clear baseline grid, hairline dividers, ample white space.'),
    motifs: ['type specimen', 'baseline grid', 'accent rule'],
  },
  gradient: {
    typo: pair('标题 56–64px，正文 12–14px，标签小号。', 'Headline 56–64px, body 12–14px, small labels.'),
    spacing: pair('磨砂面板与大圆角，光球分层，留白克制。', 'Frosted panels, large radii, layered orbs, restrained spacing.'),
    motifs: ['layered orbs', 'frosted glass', 'pill CTA'],
  },
}

function inspirationSkill(item: Inspiration): StyleSkill {
  const layout: StyleLayout =
    item.skill.layout === 'mobile'
      ? 'app'
      : item.skill.layout === 'dashboard'
        ? 'webapp'
        : item.skill.layout
  const defaults = LAYOUT_DEFAULTS[layout]
  const p = item.skill.palette
  const label = LAYOUT_LABEL[layout]
  const typography = item.skill.typography ?? defaults.typo
  const spacing = item.skill.spacing ?? defaults.spacing
  const motifs = item.skill.motifs?.length ? item.skill.motifs : defaults.motifs
  return {
    ...item.skill,
    layout,
    summary:
      item.skill.summary ??
      pair(
        `${label['zh-CN']}风格：主色 ${p.accent}，辅助色 ${p.accent2}，${p.dark ? '深色' : '浅色'}背景，展示字号 ${item.skill.displaySize}px，侧重${motifs.slice(0, 2).join('、')}。`,
        `${label['en-US']} style with accent ${p.accent}, secondary ${p.accent2}, a ${p.dark ? 'dark' : 'light'} ground, ${item.skill.displaySize}px display type, built around ${motifs.slice(0, 2).join(', ')}.`,
      ),
    typography,
    spacing,
    motifs,
    prompt: pair(
      `${item.skill.prompt['zh-CN']} 字体层级：${typography['zh-CN']} 间距与圆角：${spacing['zh-CN']} 视觉母题：${motifs.join('、')}。`,
      `${item.skill.prompt['en-US']} Type hierarchy: ${typography['en-US']} Spacing and radii: ${spacing['en-US']} Visual motifs: ${motifs.join(', ')}.`,
    ),
  }
}

export const skillLibrary: SkillEntry[] = [
  ...templates.map((tpl) => ({
    id: tpl.id,
    title: tpl.title,
    thumbUrl: tpl.cover,
    category: tpl.category,
    tags: CATEGORY_TAGS[tpl.category],
    skill: templateSkill(tpl),
    origin: 'template' as const,
  })),
  ...inspirations.map((item) => ({
    id: item.id,
    title: item.skill.name,
    thumbUrl: item.thumbUrl,
    category: item.category,
    tags: item.tags,
    skill: inspirationSkill(item),
    origin: 'inspiration' as const,
  })),
]

export const skillEntryMap = new Map(skillLibrary.map((entry) => [entry.id, entry]))

export function skillById(id: string): SkillEntry | undefined {
  return skillEntryMap.get(id)
}
