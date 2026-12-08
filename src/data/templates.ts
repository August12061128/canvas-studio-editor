import type { Element, TemplateCategory, TemplateDef } from '../types'
import {
  createEllipseElement,
  createRectElement,
  createTextElement,
} from '../lib/elements'
import { templateCover } from '../lib/svg'

const W = 1280
const H = 800

type TextOpts = {
  fontSize?: number
  fontWeight?: 400 | 500 | 600 | 700
  color?: string
  align?: 'left' | 'center' | 'right'
  lineHeight?: number
}

const R = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  opts?: { radius?: number; stroke?: string; strokeWidth?: number; opacity?: number },
) => createRectElement(x, y, w, h, { fill, ...opts })

const E = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  opts?: { stroke?: string; strokeWidth?: number; opacity?: number },
) => createEllipseElement(x, y, w, h, { fill, ...opts })

const T = (text: string, x: number, y: number, opts?: TextOpts) =>
  createTextElement(x, y, text, opts)

const TC = (text: string, cx: number, y: number, opts?: TextOpts) => {
  const el = createTextElement(0, y, text, opts)
  el.x = Math.round(cx - el.w / 2)
  return el
}

function make(
  id: string,
  zh: string,
  en: string,
  descZh: string,
  descEn: string,
  category: TemplateCategory,
  elements: Element[],
): TemplateDef {
  return {
    id,
    title: { 'zh-CN': zh, 'en-US': en },
    description: { 'zh-CN': descZh, 'en-US': descEn },
    category,
    artboard: { w: W, h: H },
    elements,
    cover: templateCover(elements, W, H),
  }
}

const aurora = make(
  'aurora-cover',
  '极光封面',
  'Aurora Cover',
  '深色渐变与柔和光晕构成的封面，适合产品发布与品牌展示。',
  'A dark gradient cover with soft glows, made for product launches.',
  'cover',
  [
    R(0, 0, W, H, '#0B1020', { radius: 0 }),
    E(700, -190, 640, 640, '#4338CA', { opacity: 0.7 }),
    E(950, 330, 540, 540, '#DB2777', { opacity: 0.35 }),
    E(600, 430, 330, 330, '#06B6D4', { opacity: 0.28 }),
    T('STUDIO — 2026 / 01', 96, 82, {
      fontSize: 14,
      fontWeight: 600,
      color: '#A5B4FC',
    }),
    T('Aurora', 92, 170, { fontSize: 104, fontWeight: 700, color: '#FFFFFF' }),
    T('A design system for\ncalm products.', 98, 312, {
      fontSize: 30,
      fontWeight: 400,
      color: '#C7D2FE',
      lineHeight: 1.45,
    }),
    R(98, 468, 190, 56, '#FFFFFF', { radius: 28 }),
    TC('Explore', 193, 485, { fontSize: 18, fontWeight: 600, color: '#111827' }),
    T('Made for people who care about details.', 98, 706, {
      fontSize: 16,
      color: '#94A3B8',
    }),
  ],
)

const launch = make(
  'product-launch',
  '新品发布海报',
  'Product Launch',
  '大字标题与几何图形的极简海报，适合新品与活动。',
  'A minimal poster with oversized type and geometric shapes.',
  'poster',
  [
    R(0, 0, W, H, '#F6F2EA', { radius: 0 }),
    R(80, 78, 1120, 2, '#111827', { radius: 0 }),
    T('NEW FORM', 76, 122, {
      fontSize: 148,
      fontWeight: 700,
      color: '#111827',
      lineHeight: 0.98,
    }),
    E(850, 320, 350, 350, '#FF5A36'),
    E(900, 370, 250, 250, '#F6F2EA'),
    T('Everyday objects,\nredesigned.', 84, 548, {
      fontSize: 26,
      color: '#57534E',
      lineHeight: 1.45,
    }),
    R(84, 654, 220, 56, '#111827', { radius: 4 }),
    TC('SHOP NOW', 194, 670, { fontSize: 16, fontWeight: 600, color: '#FFFFFF' }),
    { ...T('EDITION 04', 1124, 150, {
      fontSize: 14,
      fontWeight: 600,
      color: '#111827',
    }), rotation: 90 },
  ],
)

const social = make(
  'social-quote',
  '社交语录卡',
  'Social Quote',
  '干净的引用卡片，适合社交媒体分享观点。',
  'A clean quote card for sharing ideas on social media.',
  'social',
  [
    R(0, 0, W, H, '#EEF2FF', { radius: 0 }),
    E(40, 540, 320, 320, '#C7D2FE', { opacity: 0.7 }),
    R(200, 110, 880, 580, '#FFFFFF', { radius: 28 }),
    E(250, 160, 72, 72, '#A5B4FC'),
    T('AR', 272, 182, { fontSize: 22, fontWeight: 700, color: '#312E81' }),
    T('Alex Rivera', 342, 168, { fontSize: 22, fontWeight: 600, color: '#111827' }),
    T('@alex.design · 2h', 342, 204, { fontSize: 14, color: '#6B7280' }),
    T('“Less, but better.”', 248, 306, {
      fontSize: 52,
      fontWeight: 600,
      color: '#111827',
    }),
    T('Good design is as little design as possible.\nA small idea, repeated with care.', 250, 408, {
      fontSize: 20,
      color: '#4B5563',
      lineHeight: 1.6,
    }),
    E(250, 590, 36, 36, '#F43F5E'),
    T('♥', 260, 594, { fontSize: 20, fontWeight: 600, color: '#FFFFFF' }),
    T('2.4k', 300, 596, { fontSize: 16, fontWeight: 600, color: '#111827' }),
    E(960, 592, 28, 28, '#E5E7EB'),
    E(1004, 592, 28, 28, '#E5E7EB'),
  ],
)

const signin = make(
  'sign-in',
  '登录页',
  'Sign In',
  '深色背景上的登录卡片，含完整的表单层级。',
  'A sign-in card on a dark background with a complete form hierarchy.',
  'auth',
  [
    R(0, 0, W, H, '#0F172A', { radius: 0 }),
    E(60, 60, 360, 360, '#1E293B'),
    E(980, 420, 420, 420, '#1E1B4B'),
    R(400, 110, 480, 580, '#FFFFFF', { radius: 28 }),
    R(440, 158, 44, 44, '#3D5AFE', { radius: 12 }),
    T('C', 452, 166, { fontSize: 24, fontWeight: 700, color: '#FFFFFF' }),
    T('Welcome back', 440, 236, { fontSize: 32, fontWeight: 700, color: '#111827' }),
    T('Sign in to continue to Canvas Studio.', 440, 288, {
      fontSize: 15,
      color: '#6B7280',
    }),
    T('Email', 440, 336, { fontSize: 13, fontWeight: 600, color: '#374151' }),
    R(440, 360, 400, 52, '#F3F4F6', { radius: 10 }),
    T('you@studio.com', 456, 375, { fontSize: 15, color: '#9CA3AF' }),
    T('Password', 440, 436, { fontSize: 13, fontWeight: 600, color: '#374151' }),
    R(440, 460, 400, 52, '#F3F4F6', { radius: 10 }),
    T('••••••••', 456, 476, { fontSize: 15, color: '#6B7280' }),
    R(440, 548, 400, 52, '#3D5AFE', { radius: 12 }),
    TC('Sign in', 640, 563, { fontSize: 16, fontWeight: 600, color: '#FFFFFF' }),
    TC('Forgot password?', 640, 622, { fontSize: 14, color: '#6B7280' }),
  ],
)

const pricing = make(
  'pricing-card',
  '定价卡片',
  'Pricing Card',
  '清晰的价格与权益列表，适合 SaaS 落地页。',
  'A clear pricing card with a feature list for SaaS pages.',
  'card',
  [
    R(0, 0, W, H, '#F8FAFC', { radius: 0 }),
    E(40, 420, 360, 360, '#E2E8F0'),
    R(360, 100, 560, 600, '#FFFFFF', {
      radius: 28,
      stroke: '#E5E7EB',
      strokeWidth: 1,
    }),
    R(400, 140, 80, 28, '#EEF2FF', { radius: 14 }),
    TC('PRO', 440, 147, { fontSize: 12, fontWeight: 700, color: '#3D5AFE' }),
    T('$24', 398, 198, { fontSize: 76, fontWeight: 700, color: '#111827' }),
    T('/ month', 574, 240, { fontSize: 18, color: '#6B7280' }),
    T('Everything you need to design faster.', 400, 308, {
      fontSize: 16,
      color: '#6B7280',
    }),
    E(400, 364, 22, 22, '#DCFCE7'),
    T('✓', 406, 366, { fontSize: 14, fontWeight: 700, color: '#16A34A' }),
    T('Unlimited projects', 436, 364, { fontSize: 16, color: '#374151' }),
    E(400, 414, 22, 22, '#DCFCE7'),
    T('✓', 406, 416, { fontSize: 14, fontWeight: 700, color: '#16A34A' }),
    T('Shared component library', 436, 414, { fontSize: 16, color: '#374151' }),
    E(400, 464, 22, 22, '#DCFCE7'),
    T('✓', 406, 466, { fontSize: 14, fontWeight: 700, color: '#16A34A' }),
    T('Priority support', 436, 464, { fontSize: 16, color: '#374151' }),
    R(400, 560, 480, 52, '#111827', { radius: 12 }),
    TC('Start free trial', 640, 575, {
      fontSize: 16,
      fontWeight: 600,
      color: '#FFFFFF',
    }),
    TC('14-day trial · no card required', 640, 640, {
      fontSize: 13,
      color: '#9CA3AF',
    }),
  ],
)

const analytics = make(
  'analytics-dashboard',
  '数据概览',
  'Analytics Overview',
  '带侧边栏、指标卡与柱状图的数据面板。',
  'A dashboard with sidebar, metric cards and a bar chart.',
  'dashboard',
  [
    R(0, 0, W, H, '#F1F5F9', { radius: 0 }),
    R(0, 0, 236, H, '#0F172A', { radius: 0 }),
    E(28, 28, 30, 30, '#6366F1'),
    T('Pulse', 68, 32, { fontSize: 19, fontWeight: 600, color: '#FFFFFF' }),
    R(20, 96, 196, 38, '#1E293B', { radius: 8 }),
    T('Overview', 40, 106, { fontSize: 14, fontWeight: 600, color: '#E2E8F0' }),
    T('Reports', 40, 156, { fontSize: 14, color: '#94A3B8' }),
    T('Customers', 40, 204, { fontSize: 14, color: '#94A3B8' }),
    T('Settings', 40, 252, { fontSize: 14, color: '#94A3B8' }),
    T('Overview', 276, 44, { fontSize: 30, fontWeight: 700, color: '#0F172A' }),
    T('Your workspace at a glance', 276, 90, { fontSize: 14, color: '#64748B' }),
    R(276, 128, 280, 116, '#FFFFFF', { radius: 16 }),
    R(566, 128, 280, 116, '#FFFFFF', { radius: 16 }),
    R(856, 128, 280, 116, '#FFFFFF', { radius: 16 }),
    T('REVENUE', 300, 150, { fontSize: 11, fontWeight: 600, color: '#94A3B8' }),
    T('$48,210', 300, 174, { fontSize: 28, fontWeight: 700, color: '#0F172A' }),
    T('ACTIVE USERS', 590, 150, { fontSize: 11, fontWeight: 600, color: '#94A3B8' }),
    T('12,840', 590, 174, { fontSize: 28, fontWeight: 700, color: '#0F172A' }),
    T('CONVERSION', 880, 150, { fontSize: 11, fontWeight: 600, color: '#94A3B8' }),
    T('4.6%', 880, 174, { fontSize: 28, fontWeight: 700, color: '#0F172A' }),
    R(276, 268, 950, 270, '#FFFFFF', { radius: 16 }),
    T('Weekly activity', 304, 294, { fontSize: 16, fontWeight: 600, color: '#0F172A' }),
    ...Array.from({ length: 12 }, (_, i) => {
      const heights = [54, 86, 70, 118, 96, 142, 120, 168, 148, 190, 160, 132]
      const h = heights[i]
      const colors = ['#C7D2FE', '#A5B4FC', '#818CF8', '#6366F1']
      return R(320 + i * 72, 500 - h, 40, h, colors[i % 4], { radius: 6 })
    }),
    R(276, 562, 460, 190, '#FFFFFF', { radius: 16 }),
    T('Top pages', 304, 588, { fontSize: 16, fontWeight: 600, color: '#0F172A' }),
    T('/home', 304, 624, { fontSize: 13, color: '#64748B' }),
    T('/pricing', 304, 654, { fontSize: 13, color: '#64748B' }),
    T('/docs', 304, 684, { fontSize: 13, color: '#64748B' }),
    T('8,420', 660, 624, { fontSize: 13, fontWeight: 600, color: '#0F172A', align: 'right' }),
    T('3,180', 660, 654, { fontSize: 13, fontWeight: 600, color: '#0F172A', align: 'right' }),
    T('1,940', 660, 684, { fontSize: 13, fontWeight: 600, color: '#0F172A', align: 'right' }),
    R(766, 562, 460, 190, '#FFFFFF', { radius: 16 }),
    T('Recent activity', 794, 588, { fontSize: 16, fontWeight: 600, color: '#0F172A' }),
    T('New project created', 794, 628, { fontSize: 13, color: '#64748B' }),
    T('Design review scheduled', 794, 660, { fontSize: 13, color: '#64748B' }),
    T('4 new comments', 794, 692, { fontSize: 13, color: '#64748B' }),
  ],
)

const mobilePromo = make(
  'mobile-promo',
  '移动应用推广',
  'Mobile Promo',
  '带手机界面的应用推广页，适合应用商店落地。',
  'An app promo layout with a phone mockup and call to action.',
  'mobile',
  [
    R(0, 0, W, H, '#FDF2F8', { radius: 0 }),
    E(620, 500, 440, 440, '#FBCFE8', { opacity: 0.7 }),
    T('Your day,\norganized.', 92, 142, {
      fontSize: 64,
      fontWeight: 700,
      color: '#831843',
      lineHeight: 1.08,
    }),
    T('A calm place for tasks, notes and\neverything in between.', 98, 356, {
      fontSize: 20,
      color: '#9D174D',
      lineHeight: 1.6,
    }),
    R(98, 468, 168, 52, '#111827', { radius: 10 }),
    T('App Store', 122, 483, { fontSize: 15, fontWeight: 600, color: '#FFFFFF' }),
    R(282, 468, 168, 52, '#FFFFFF', {
      radius: 10,
      stroke: '#831843',
      strokeWidth: 1,
    }),
    T('Google Play', 304, 483, { fontSize: 15, fontWeight: 600, color: '#831843' }),
    R(760, 80, 330, 640, '#111827', { radius: 44 }),
    R(776, 96, 298, 608, '#FFFFFF', { radius: 30 }),
    T('9:41', 796, 112, { fontSize: 12, fontWeight: 600, color: '#111827' }),
    T('Today', 796, 152, { fontSize: 26, fontWeight: 700, color: '#111827' }),
    T('Tuesday, Oct 14', 796, 190, { fontSize: 12, color: '#9CA3AF' }),
    R(796, 220, 258, 92, '#FCE7F3', { radius: 16 }),
    T('Design review', 814, 238, { fontSize: 15, fontWeight: 600, color: '#831843' }),
    T('10:30 — 11:15', 814, 264, { fontSize: 12, color: '#9D174D' }),
    R(796, 326, 258, 72, '#F9FAFB', { radius: 14 }),
    E(810, 342, 40, 40, '#E0E7FF'),
    T('Send launch notes', 864, 346, { fontSize: 14, fontWeight: 500, color: '#111827' }),
    T('9:00', 864, 370, { fontSize: 11, color: '#9CA3AF' }),
    R(796, 412, 258, 72, '#F9FAFB', { radius: 14 }),
    E(810, 428, 40, 40, '#FEF3C7'),
    T('Polish onboarding', 864, 432, { fontSize: 14, fontWeight: 500, color: '#111827' }),
    T('Tomorrow', 864, 456, { fontSize: 11, color: '#9CA3AF' }),
    R(796, 590, 258, 82, '#FDF2F8', { radius: 18 }),
    T('+ New task', 900, 620, { fontSize: 15, fontWeight: 600, color: '#831843' }),
    R(796, 650, 258, 4, '#111827', { radius: 2 }),
  ],
)

const summerSale = make(
  'summer-sale',
  '夏季促销横幅',
  'Summer Sale',
  '暖色促销横幅，可直接用于电商活动页。',
  'A warm promotional banner for seasonal e-commerce campaigns.',
  'ecommerce',
  [
    R(0, 0, W, H, '#FEF3C7', { radius: 0 }),
    T('SUMMER\nSALE', 72, 112, {
      fontSize: 132,
      fontWeight: 700,
      color: '#B45309',
      lineHeight: 0.95,
    }),
    T('Up to 50% off selected pieces.', 84, 460, {
      fontSize: 28,
      color: '#92400E',
    }),
    R(84, 530, 224, 56, '#B45309', { radius: 6 }),
    TC('SHOP THE SALE', 196, 546, {
      fontSize: 14,
      fontWeight: 700,
      color: '#FFFFFF',
    }),
    E(860, 170, 360, 360, '#F59E0B'),
    R(1000, 246, 100, 300, '#FFFFFF', { radius: 40 }),
    R(1010, 206, 80, 52, '#FFFFFF', { radius: 14 }),
    R(1018, 334, 64, 96, '#FEF3C7', { radius: 6 }),
    T('SUN', 1028, 358, { fontSize: 15, fontWeight: 700, color: '#B45309' }),
    E(1120, 420, 112, 112, '#111827'),
    T('-50%', 1142, 464, { fontSize: 20, fontWeight: 700, color: '#FFFFFF' }),
  ],
)

const designWeek = make(
  'design-week',
  '设计周海报',
  'Design Week',
  '高饱和活动海报，适合讲座、展览与工作坊。',
  'A bold event poster for talks, exhibitions and workshops.',
  'poster',
  [
    R(0, 0, W, H, '#0F766E', { radius: 0 }),
    E(740, 60, 480, 480, '#14B8A6', { opacity: 0.55 }),
    E(980, 360, 300, 300, '#99F6E4', { opacity: 0.25 }),
    T('DESIGN\nWEEK', 76, 112, {
      fontSize: 118,
      fontWeight: 700,
      color: '#FFFFFF',
      lineHeight: 0.98,
    }),
    T('OCT 12–18 · 2026', 86, 424, {
      fontSize: 26,
      fontWeight: 600,
      color: '#99F6E4',
    }),
    T('Talks, workshops and studio tours\nacross the city.', 86, 474, {
      fontSize: 19,
      color: '#CCFBF1',
      lineHeight: 1.6,
    }),
    R(86, 584, 200, 54, '#FFFFFF', { radius: 27 }),
    TC('Get tickets', 186, 599, {
      fontSize: 16,
      fontWeight: 600,
      color: '#0F766E',
    }),
    ...Array.from({ length: 24 }, (_, i) => {
      const col = i % 6
      const row = Math.floor(i / 6)
      return E(920 + col * 42, 560 + row * 42, 10, 10, '#FFFFFF', { opacity: 0.5 })
    }),
  ],
)

const portfolio = make(
  'portfolio-cover',
  '作品集封面',
  'Portfolio Cover',
  '克制的深色作品集封面，适合个人品牌。',
  'A restrained dark portfolio cover for personal brands.',
  'cover',
  [
    R(0, 0, W, H, '#111827', { radius: 0 }),
    E(1010, 96, 180, 180, '#F59E0B', { opacity: 0.9 }),
    T('SELECTED\nWORK', 76, 104, {
      fontSize: 92,
      fontWeight: 700,
      color: '#F9FAFB',
      lineHeight: 1.02,
    }),
    T('2022 — 2026', 82, 352, { fontSize: 20, color: '#9CA3AF' }),
    R(80, 430, 340, 220, '#1F2937', { radius: 16 }),
    T('Brand system', 104, 606, { fontSize: 14, color: '#E5E7EB' }),
    R(450, 430, 340, 220, '#312E81', { radius: 16 }),
    T('Mobile product', 474, 606, { fontSize: 14, color: '#E5E7EB' }),
    R(820, 430, 360, 220, '#4C1D95', { radius: 16 }),
    T('Editorial', 844, 606, { fontSize: 14, color: '#E5E7EB' }),
    T('Nora Chen — Product Designer', 82, 720, {
      fontSize: 14,
      color: '#E5E7EB',
    }),
  ],
)

const musicPlayer = make(
  'music-player',
  '音乐播放卡',
  'Music Player',
  '带封面、进度条与播放按钮的深色播放器卡片。',
  'A dark music player card with artwork, progress and a play button.',
  'card',
  [
    R(0, 0, W, H, '#1E1B4B', { radius: 0 }),
    E(60, 40, 340, 340, '#4C1D95', { opacity: 0.7 }),
    E(940, 480, 400, 400, '#831843', { opacity: 0.4 }),
    R(380, 100, 520, 600, '#312E81', { radius: 36, opacity: 0.95 }),
    R(420, 140, 440, 300, '#8B5CF6', { radius: 20 }),
    E(520, 168, 240, 240, '#A78BFA', { opacity: 0.55 }),
    E(580, 228, 120, 120, '#C4B5FD'),
    T('Midnight Drive', 420, 474, {
      fontSize: 28,
      fontWeight: 600,
      color: '#FFFFFF',
    }),
    T('The Night Shift', 420, 516, { fontSize: 16, color: '#C7D2FE' }),
    R(420, 572, 440, 6, '#4C1D95', { radius: 3 }),
    R(420, 572, 240, 6, '#C4B5FD', { radius: 3 }),
    T('2:14', 420, 590, { fontSize: 12, color: '#A5B4FC' }),
    T('4:02', 816, 590, { fontSize: 12, color: '#A5B4FC' }),
    E(610, 616, 60, 60, '#FFFFFF'),
    T('▶', 628, 632, { fontSize: 20, fontWeight: 700, color: '#312E81' }),
  ],
)

const travel = make(
  'north-coast',
  '旅行海报',
  'North Coast',
  '清爽的旅行主题海报，适合游记与目的地推广。',
  'A breezy travel poster for journals and destination campaigns.',
  'poster',
  [
    R(0, 0, W, H, '#DBEAFE', { radius: 0 }),
    E(920, 70, 220, 220, '#F59E0B'),
    E(600, 470, 620, 420, '#93C5FD'),
    E(820, 510, 560, 380, '#60A5FA'),
    T('NORTH\nCOAST', 76, 128, {
      fontSize: 100,
      fontWeight: 700,
      color: '#1E3A8A',
      lineHeight: 1,
    }),
    T('Slow roads, cold water,\nand a week offline.', 84, 386, {
      fontSize: 22,
      color: '#1E40AF',
      lineHeight: 1.6,
    }),
    R(84, 492, 160, 3, '#1E3A8A', { radius: 0 }),
    T('FIELD NOTES / 04', 84, 518, {
      fontSize: 13,
      fontWeight: 600,
      color: '#1E3A8A',
    }),
    R(0, 720, W, 80, '#1E3A8A', { radius: 0 }),
    T('TRAVEL JOURNAL', 48, 746, {
      fontSize: 16,
      fontWeight: 600,
      color: '#DBEAFE',
    }),
  ],
)

export const templates: TemplateDef[] = [
  aurora,
  launch,
  social,
  signin,
  pricing,
  analytics,
  mobilePromo,
  summerSale,
  designWeek,
  portfolio,
  musicPlayer,
  travel,
]

export const templateCategories: TemplateCategory[] = [
  'cover',
  'poster',
  'social',
  'auth',
  'card',
  'dashboard',
  'mobile',
  'ecommerce',
  'banner',
]
