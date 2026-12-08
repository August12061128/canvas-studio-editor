import type {
  Inspiration,
  InspirationSource,
  StyleLayout,
  StylePalette,
  StyleSkill,
  TemplateCategory,
} from '../types'
import { escapeXml, svgDataUrl } from '../lib/svg'
import { FONT_FAMILY } from '../lib/elements'
import { luminance } from '../ai/color'

interface Palette {
  bg: string
  bg2: string
  accent: string
  accent2: string
  fg: string
  muted: string
  panel: string
}

const palettes: Palette[] = [
  { bg: '#0B1020', bg2: '#1E1B4B', accent: '#6366F1', accent2: '#F472B6', fg: '#F8FAFC', muted: '#94A3B8', panel: '#151A2E' },
  { bg: '#F5F1E8', bg2: '#FDE8D7', accent: '#E4572E', accent2: '#1F2937', fg: '#1F2937', muted: '#8A8175', panel: '#FFFFFF' },
  { bg: '#ECFDF5', bg2: '#D1FAE5', accent: '#0F766E', accent2: '#99F6E4', fg: '#064E3B', muted: '#6B7280', panel: '#FFFFFF' },
  { bg: '#EEF2FF', bg2: '#E0E7FF', accent: '#3D5AFE', accent2: '#A5B4FC', fg: '#1E1B4B', muted: '#6B7280', panel: '#FFFFFF' },
  { bg: '#FFF7ED', bg2: '#FFEDD5', accent: '#EA580C', accent2: '#FDBA74', fg: '#431407', muted: '#9A3412', panel: '#FFFFFF' },
  { bg: '#052E16', bg2: '#064E3B', accent: '#22C55E', accent2: '#86EFAC', fg: '#F0FDF4', muted: '#86EFAC', panel: '#0A3D1F' },
  { bg: '#FAF5FF', bg2: '#F3E8FF', accent: '#7C3AED', accent2: '#DDD6FE', fg: '#3B0764', muted: '#8B5CF6', panel: '#FFFFFF' },
  { bg: '#F8FAFC', bg2: '#E2E8F0', accent: '#0F172A', accent2: '#CBD5E1', fg: '#0F172A', muted: '#64748B', panel: '#FFFFFF' },
  { bg: '#FFF1F2', bg2: '#FFE4E6', accent: '#F43F5E', accent2: '#FECDD3', fg: '#4C0519', muted: '#9F1239', panel: '#FFFFFF' },
  { bg: '#082F49', bg2: '#0C4A6E', accent: '#0EA5E9', accent2: '#BAE6FD', fg: '#F0F9FF', muted: '#7DD3FC', panel: '#0C4A6E' },
]

const font = FONT_FAMILY.replace(/"/g, "'")

const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  rx = 0,
  opacity = 1,
) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" opacity="${opacity}"/>`

const circle = (cx: number, cy: number, r: number, fill: string, opacity = 1) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" opacity="${opacity}"/>`

const text = (
  x: number,
  y: number,
  size: number,
  weight: number,
  fill: string,
  content: string,
  anchor: 'start' | 'middle' | 'end' = 'start',
  opacity = 1,
  letterSpacing = 0,
) => {
  const lines = String(content).split('\n')
  const spans = lines
    .map((line, index) => {
      const dy = index === 0 ? 0 : Math.round(size * 1.2)
      return `<tspan x="${x}"${index === 0 ? '' : ` dy="${dy}"`}>${escapeXml(line)}</tspan>`
    })
    .join('')
  return `<text x="${x}" y="${y}" font-family="${escapeXml(font)}" font-size="${size}" font-weight="${weight}" fill="${fill}" opacity="${opacity}" text-anchor="${anchor}" letter-spacing="${letterSpacing}" xml:space="preserve">${spans}</text>`
}

function shell(w: number, h: number, p: Palette, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg}"/><stop offset="1" stop-color="${p.bg2}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#bg)"/>${body}</svg>`
}

function mobileLayout(p: Palette, i: number): string {
  const body = [
    circle(110, 160, 180, p.accent, 0.18),
    circle(710, 860, 220, p.accent2, 0.16),
    text(64, 92, 13, 600, p.muted, `MOBILE / ${String(i + 1).padStart(2, '0')}`, 'start', 0.9, 1.5),
    text(64, 146, 46, 700, p.fg, 'Make it\neasy to begin.', 'start', 1),
    rect(236, 252, 328, 660, p.fg, 54),
    rect(250, 266, 300, 632, p.panel, 42),
    text(282, 300, 12, 600, p.muted, '9:41'),
    text(282, 354, 30, 700, p.fg, 'Today'),
    text(282, 382, 12, 400, p.muted, 'Tuesday, Oct 14'),
    rect(282, 410, 236, 96, p.accent2, 18, 0.35),
    text(302, 438, 15, 600, p.fg, 'Design review'),
    text(302, 462, 11, 400, p.muted, '10:30 — 11:15'),
    rect(282, 524, 236, 74, p.bg, 16, 0.55),
    circle(302, 548, 16, p.accent, 0.8),
    text(330, 546, 13, 500, p.fg, 'Send launch notes'),
    text(330, 568, 10, 400, p.muted, '9:00'),
    rect(282, 614, 236, 74, p.bg, 16, 0.55),
    circle(302, 638, 16, p.accent2, 0.8),
    text(330, 636, 13, 500, p.fg, 'Polish onboarding'),
    text(330, 658, 10, 400, p.muted, 'Tomorrow'),
    rect(282, 748, 236, 56, p.accent, 28),
    text(400, 782, 13, 600, p.panel, 'Add task', 'middle'),
    rect(322, 850, 156, 4, p.fg, 2, 0.85),
  ].join('')
  return shell(800, 1000, p, body)
}

function dashboardLayout(p: Palette): string {
  const heights = [60, 90, 74, 120, 98, 142, 120, 170, 150, 190]
  const bars = heights
    .map((h, idx) => rect(300 + idx * 44, 520 - h, 24, h, idx % 2 ? p.accent : p.accent2, 6, idx % 2 ? 1 : 0.9))
    .join('')
  const body = [
    rect(60, 60, 680, 520, p.bg, 24, 0.35),
    rect(60, 60, 680, 520, p.panel, 24),
    rect(60, 60, 180, 520, p.fg, 24),
    rect(84, 84, 132, 24, p.accent, 8, 0.9),
    text(84, 178, 13, 600, p.muted, 'Overview'),
    text(84, 216, 13, 500, p.muted, 'Reports', 'start', 0.75),
    text(84, 254, 13, 500, p.muted, 'Customers', 'start', 0.75),
    text(84, 292, 13, 500, p.muted, 'Settings', 'start', 0.75),
    text(272, 116, 32, 700, p.fg, 'Overview'),
    text(272, 146, 12, 400, p.muted, 'Your workspace at a glance'),
    rect(272, 176, 200, 92, p.bg, 16, 0.45),
    rect(492, 176, 200, 92, p.bg, 16, 0.45),
    text(292, 202, 10, 600, p.muted, 'REVENUE'),
    text(292, 232, 24, 700, p.fg, '$48,210'),
    text(512, 202, 10, 600, p.muted, 'ACTIVE USERS'),
    text(512, 232, 24, 700, p.fg, '12,840'),
    rect(272, 292, 420, 252, p.bg, 16, 0.45),
    text(292, 322, 14, 600, p.fg, 'Weekly activity'),
    bars,
    text(660, 116, 30, 700, p.accent, '↗ 24%', 'end'),
  ].join('')
  return shell(800, 640, p, body)
}

function posterLayout(p: Palette, i: number): string {
  const body = [
    circle(620, 320, 190, p.accent, 0.92),
    circle(620, 320, 96, p.bg, 0.55),
    text(64, 110, 12, 600, p.muted, `SERIES ${String(i + 1).padStart(2, '0')}`, 'start', 0.9, 2),
    text(60, 260, 128, 700, p.fg, 'FORM\n&\nSPACE', 'start', 1),
    text(66, 700, 20, 500, p.muted, 'Type, grid and a little\nbit of air.', 'start', 1),
    rect(66, 800, 668, 2, p.fg, 0, 0.25),
    text(66, 840, 12, 600, p.fg, 'STUDIO EDITION'),
    text(734, 840, 12, 600, p.fg, '2026', 'end'),
  ].join('')
  return shell(800, 1000, p, body)
}

function cardLayout(p: Palette): string {
  const body = [
    circle(90, 120, 220, p.accent, 0.16),
    circle(720, 690, 260, p.accent2, 0.22),
    rect(120, 140, 560, 520, p.panel, 32),
    circle(168, 190, 34, p.accent, 0.9),
    text(166, 199, 18, 700, p.panel, 'N', 'middle'),
    text(222, 186, 18, 600, p.fg, 'Nora Chen'),
    text(222, 214, 12, 400, p.muted, '@nora.design'),
    text(160, 320, 54, 600, p.fg, '“Make it\nquiet, then\nmake it clear.”', 'start', 1),
    text(160, 540, 15, 400, p.muted, 'Notes on design, patience and\nleaving things out.'),
    rect(160, 594, 32, 4, p.accent, 2),
    text(160, 630, 12, 500, p.muted, '12:40 PM · Oct 2026'),
  ].join('')
  return shell(800, 800, p, body)
}

function landingLayout(p: Palette): string {
  const body = [
    rect(60, 60, 680, 580, p.panel, 22),
    rect(60, 60, 680, 46, p.bg, 22, 0.55),
    circle(84, 83, 6, p.accent),
    circle(104, 83, 6, p.accent2),
    circle(124, 83, 6, p.muted, 0.5),
    text(100, 150, 12, 600, p.fg, 'STUDIO'),
    text(100, 242, 62, 700, p.fg, 'Build less,\nbetter.'),
    text(102, 342, 16, 400, p.muted, 'A small studio for teams who care\nabout the details.'),
    rect(102, 400, 148, 44, p.accent, 22),
    text(176, 428, 13, 600, p.panel, 'Start a project', 'middle'),
    text(268, 428, 13, 500, p.fg, 'See the work'),
    rect(470, 160, 220, 300, p.accent2, 20, 0.35),
    circle(580, 250, 54, p.accent, 0.9),
    rect(500, 330, 160, 10, p.fg, 5, 0.75),
    rect(500, 356, 120, 10, p.fg, 5, 0.45),
    rect(500, 382, 140, 10, p.fg, 5, 0.25),
    text(102, 590, 12, 500, p.muted, 'Selected projects 2022 — 2026'),
  ].join('')
  return shell(800, 700, p, body)
}

function socialLayout(p: Palette): string {
  const body = [
    rect(90, 80, 620, 660, p.panel, 28),
    circle(138, 130, 26, p.accent, 0.9),
    text(180, 124, 16, 600, p.fg, 'Studio North'),
    text(180, 148, 11, 400, p.muted, '2h · Product design'),
    rect(120, 184, 560, 330, p.accent, 20, 0.16),
    circle(290, 340, 86, p.accent, 0.85),
    rect(400, 292, 200, 14, p.fg, 7, 0.8),
    rect(400, 322, 150, 14, p.fg, 7, 0.55),
    rect(400, 352, 180, 14, p.fg, 7, 0.35),
    text(120, 566, 20, 500, p.fg, 'A quieter interface for a\nlouder world.'),
    circle(136, 668, 14, p.accent, 0.85),
    circle(170, 668, 14, p.accent2, 0.85),
    text(200, 673, 12, 500, p.muted, '128 likes'),
  ].join('')
  return shell(800, 820, p, body)
}

function typographyLayout(p: Palette): string {
  const body = [
    circle(560, 300, 250, p.accent, 0.16),
    text(60, 210, 300, 700, p.fg, 'Aa', 'start', 1),
    text(66, 300, 13, 600, p.muted, 'TYPE SPECIMEN / 01', 'start', 1, 3),
    rect(66, 520, 668, 2, p.fg, 0, 0.25),
    text(66, 580, 44, 600, p.fg, 'A study in\ncontrast.'),
    text(66, 700, 15, 400, p.muted, 'Display: 300 / Text: 15\nGrid: 8px baseline'),
    rect(66, 800, 320, 4, p.accent, 2),
    text(66, 862, 12, 500, p.muted, 'SPECIMEN NO. 04'),
  ].join('')
  return shell(800, 900, p, body)
}

function gradientLayout(p: Palette): string {
  const body = [
    circle(200, 180, 240, p.accent, 0.55),
    circle(620, 420, 300, p.accent2, 0.35),
    circle(700, 120, 150, p.fg, 0.12),
    rect(90, 90, 620, 420, p.panel, 28, 0.35),
    text(130, 220, 13, 600, p.muted, 'BRAND / 2026', 'start', 0.9, 2),
    text(126, 320, 58, 700, p.fg, 'Soft\nsystems.', 'start', 1),
    rect(130, 400, 110, 40, p.accent, 20),
    text(185, 425, 12, 600, p.panel, 'Explore', 'middle'),
    text(130, 480, 12, 500, p.muted, 'A visual language for digital products.'),
  ].join('')
  return shell(800, 600, p, body)
}

const names = [
  'Fintech Dashboard',
  'Travel App',
  'Brand Identity',
  'Studio Landing',
  'Music Player',
  'Journal App',
  'Portfolio Grid',
  'Event Poster',
  'Checkout Flow',
  'Onboarding',
  'Editorial Layout',
  'Analytics Redesign',
  'Coffee Brand',
  'Fitness Tracker',
  'Magazine Cover',
  'SaaS Pricing',
  'Wallet Concept',
  'Recipe App',
  'Design System',
  'Poster Series',
]

const tagSets = {
  mobile: ['mobile', 'app', 'ui'],
  dashboard: ['dashboard', 'data', 'web'],
  poster: ['poster', 'type', 'print'],
  card: ['card', 'social', 'quote'],
  landing: ['web', 'landing', 'hero'],
  social: ['social', 'post', 'brand'],
  typography: ['type', 'editorial', 'print'],
  gradient: ['cover', 'gradient', 'brand'],
}

const layouts = [
  { key: 'mobile', category: 'mobile' as TemplateCategory, h: 1000, render: mobileLayout },
  { key: 'dashboard', category: 'dashboard' as TemplateCategory, h: 640, render: dashboardLayout },
  { key: 'poster', category: 'poster' as TemplateCategory, h: 1000, render: posterLayout },
  { key: 'card', category: 'card' as TemplateCategory, h: 800, render: cardLayout },
  { key: 'landing', category: 'cover' as TemplateCategory, h: 700, render: landingLayout },
  { key: 'social', category: 'social' as TemplateCategory, h: 820, render: socialLayout },
  { key: 'typography', category: 'poster' as TemplateCategory, h: 900, render: typographyLayout },
  { key: 'gradient', category: 'banner' as TemplateCategory, h: 600, render: gradientLayout },
]

const paletteNames = [
  { zh: '午夜', en: 'Midnight' },
  { zh: '暖砂', en: 'Warm sand' },
  { zh: '薄荷', en: 'Mint' },
  { zh: '靛蓝', en: 'Indigo' },
  { zh: '落日', en: 'Sunset' },
  { zh: '森林', en: 'Forest' },
  { zh: '薰衣草', en: 'Lavender' },
  { zh: '极简灰', en: 'Minimal grey' },
  { zh: '玫瑰', en: 'Rose' },
  { zh: '深海', en: 'Deep ocean' },
]

const layoutSkillInfo: Partial<
  Record<
    StyleLayout,
    {
      zh: string
      en: string
      displaySize: number
      bodySize: number
      weight: 400 | 500 | 600 | 700
      keywords: string[]
      promptZh: string
      promptEn: string
    }
  >
> = {
  mobile: {
    zh: '移动应用',
    en: 'Mobile app',
    displaySize: 46,
    bodySize: 13,
    weight: 700,
    keywords: ['手机', 'app', 'iphone', 'ui', 'mobile'],
    promptZh:
      '竖屏移动界面：手机外框、顶部问候与日期、两张任务卡片、主色胶囊按钮，柔和光晕与大圆角。',
    promptEn:
      'Vertical mobile UI in a phone frame: greeting and date, two task cards, a pill primary button, soft glows and large radii.',
  },
  dashboard: {
    zh: '数据面板',
    en: 'Dashboard',
    displaySize: 32,
    bodySize: 12,
    weight: 700,
    keywords: ['dashboard', '数据', '图表', 'analytics', '后台'],
    promptZh:
      '数据面板：深色侧栏、两个 KPI 卡片、柱状图、标题与增长徽标，严谨网格与高可读性。',
    promptEn:
      'Analytics dashboard: dark sidebar, two KPI cards, bar chart, headline and growth badge, strict grid and high legibility.',
  },
  poster: {
    zh: '编辑海报',
    en: 'Editorial poster',
    displaySize: 128,
    bodySize: 20,
    weight: 700,
    keywords: ['海报', 'poster', '封面', 'print', '大字'],
    promptZh:
      '编辑感海报：超大字标题、一个几何圆形、小号字距标签、细分隔线与底部信息，大面积留白。',
    promptEn:
      'Editorial poster: oversized headline, one geometric disc, small tracked label, hairline rule and footer meta with generous white space.',
  },
  card: {
    zh: '语录卡片',
    en: 'Quote card',
    displaySize: 54,
    bodySize: 15,
    weight: 600,
    keywords: ['卡片', 'quote', '语录', 'card', '引用'],
    promptZh:
      '居中圆角卡片：头像与署名、大字语录、说明文字、强调短线，背景两团柔和光晕。',
    promptEn:
      'Centered rounded quote card: avatar and name, large quote, caption, accent rule and two soft background glows.',
  },
  landing: {
    zh: '落地页',
    en: 'Landing page',
    displaySize: 62,
    bodySize: 16,
    weight: 700,
    keywords: ['落地页', 'landing', '首页', '网站', 'web', 'hero'],
    promptZh:
      '浏览器窗口中的落地页：导航、大标题、副文案、主色胶囊按钮，右侧分层视觉面板。',
    promptEn:
      'Landing hero inside a browser frame: nav, large headline, supporting copy, pill CTA and a layered visual panel on the right.',
  },
  social: {
    zh: '社交动态',
    en: 'Social post',
    displaySize: 36,
    bodySize: 14,
    weight: 600,
    keywords: ['社交', 'social', '帖子', 'instagram', '小红书'],
    promptZh:
      '社交动态：白色圆角面板、头像与账号行、大块媒体区、两行文案、点赞与时间信息。',
    promptEn:
      'Social post: white rounded panel, avatar row, large media block, two-line caption, likes and time meta.',
  },
  typography: {
    zh: '字体海报',
    en: 'Type specimen',
    displaySize: 44,
    bodySize: 15,
    weight: 600,
    keywords: ['字体', 'typography', '排版', 'specimen', 'type'],
    promptZh:
      '字体样张：巨大展示字母、样张标签、细线分割、中号宣言、字阶说明与强调色横条。',
    promptEn:
      'Type specimen: giant display letter, specimen label, hairline divider, mid-size statement, type specs and accent bar.',
  },
  gradient: {
    zh: '渐变横幅',
    en: 'Gradient banner',
    displaySize: 58,
    bodySize: 12,
    weight: 700,
    keywords: ['渐变', 'gradient', 'banner', '横幅', '光晕'],
    promptZh:
      '渐变横幅：多层彩色光球、磨砂玻璃面板、小标签、柔和标题与胶囊按钮。',
    promptEn:
      'Gradient banner: layered color orbs, frosted glass panel, small label, soft headline and pill button.',
  },
}

const sources: InspirationSource[] = ['dribbble', 'pinterest', 'behance']
const sourceUrls: Record<InspirationSource, string> = {
  dribbble: 'https://dribbble.com/',
  pinterest: 'https://www.pinterest.com/',
  behance: 'https://www.behance.net/',
}

export const inspirations: Inspiration[] = Array.from({ length: 80 }, (_, i) => {
  const layout = layouts[Math.floor(i / 10) % layouts.length]
  const p = palettes[i % palettes.length]
  const body = layout.render(p, i)
  const svg = shell(800, layout.h, p, body)
  const name = names[i % names.length]
  const source = sources[i % sources.length]
  const layoutKey = layout.key as StyleLayout
  const info = layoutSkillInfo[layoutKey] ?? layoutSkillInfo.mobile!
  const paletteName = paletteNames[i % palettes.length]
  const skillPalette: StylePalette = {
    ...p,
    dark: luminance(p.bg) < 0.5,
  }
  const skill: StyleSkill = {
    id: `skill-${i + 1}`,
    name: {
      'zh-CN': `${info.zh} · ${paletteName.zh}`,
      'en-US': `${info.en} · ${paletteName.en}`,
    },
    layout: layoutKey,
    palette: skillPalette,
    displaySize: info.displaySize,
    bodySize: info.bodySize,
    weight: info.weight,
    keywords: [...tagSets[layoutKey as keyof typeof tagSets], ...info.keywords],
    prompt: {
      'zh-CN': `${info.promptZh} 主色 ${p.accent}，辅助色 ${p.accent2}，背景 ${p.bg} 到 ${p.bg2}，正文色 ${p.fg}，次级文字 ${p.muted}，卡片底色 ${p.panel}。`,
      'en-US': `${info.promptEn} Primary ${p.accent}, secondary ${p.accent2}, background ${p.bg} to ${p.bg2}, text ${p.fg}, muted ${p.muted}, panel ${p.panel}.`,
    },
  }
  return {
    id: `insp-${i + 1}`,
    title: `${name} — 0${(i % 9) + 1}`,
    source,
    sourceUrl: sourceUrls[source],
    thumbUrl: svgDataUrl(svg),
    width: 800,
    height: layout.h,
    category: layout.category,
    tags: tagSets[layoutKey as keyof typeof tagSets],
    skill,
  }
})
