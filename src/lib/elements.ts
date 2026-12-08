import type {
  Doc,
  Element,
  EllipseElement,
  ImageElement,
  RectElement,
  TextElement,
} from '../types'

export const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Segoe UI", "Microsoft YaHei", sans-serif'

let measureCtx: CanvasRenderingContext2D | null = null

function getMeasureCtx() {
  if (!measureCtx) {
    measureCtx = document.createElement('canvas').getContext('2d')
  }
  return measureCtx
}

export function measureText(
  text: string,
  fontSize: number,
  fontWeight: number,
  lineHeight: number,
  family = FONT_FAMILY,
): { w: number; h: number } {
  const lines = text.split('\n')
  const ctx = getMeasureCtx()
  let width = 1
  if (ctx) {
    ctx.font = `${fontWeight} ${fontSize}px ${family}`
    for (const line of lines) {
      width = Math.max(width, ctx.measureText(line || ' ').width)
    }
  } else {
    width = fontSize * 0.6 * Math.max(...lines.map((l) => l.length), 1)
  }
  const h = Math.max(1, lines.length) * fontSize * lineHeight
  return { w: Math.ceil(width + 4), h: Math.ceil(h + 4) }
}

export function fitTextElement(el: TextElement): TextElement {
  const size = measureText(el.text, el.fontSize, el.fontWeight, el.lineHeight, el.fontFamily)
  return { ...el, w: size.w, h: size.h }
}

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export function createTextElement(
  x: number,
  y: number,
  text: string,
  opts?: Partial<Pick<TextElement, 'fontSize' | 'fontWeight' | 'color' | 'align' | 'lineHeight'>>,
): TextElement {
  const fontSize = opts?.fontSize ?? 28
  const fontWeight = opts?.fontWeight ?? 600
  const lineHeight = opts?.lineHeight ?? 1.25
  const size = measureText(text, fontSize, fontWeight, lineHeight)
  return {
    id: uid(),
    type: 'text',
    x,
    y,
    w: size.w,
    h: size.h,
    rotation: 0,
    opacity: 1,
    text,
    fontSize,
    fontWeight,
    color: opts?.color ?? '#111827',
    align: opts?.align ?? 'left',
    lineHeight,
  }
}

export function createRectElement(
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: Partial<Pick<RectElement, 'fill' | 'stroke' | 'strokeWidth' | 'radius' | 'opacity'>>,
): RectElement {
  return {
    id: uid(),
    type: 'rect',
    x,
    y,
    w,
    h,
    rotation: 0,
    opacity: opts?.opacity ?? 1,
    radius: opts?.radius ?? 8,
    fill: opts?.fill ?? '#3D5AFE',
    stroke: opts?.stroke ?? '#111827',
    strokeWidth: opts?.strokeWidth ?? 0,
  }
}

export function createEllipseElement(
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: Partial<Pick<EllipseElement, 'fill' | 'stroke' | 'strokeWidth' | 'opacity'>>,
): EllipseElement {
  return {
    id: uid(),
    type: 'ellipse',
    x,
    y,
    w,
    h,
    rotation: 0,
    opacity: opts?.opacity ?? 1,
    fill: opts?.fill ?? '#FFB020',
    stroke: opts?.stroke ?? '#111827',
    strokeWidth: opts?.strokeWidth ?? 0,
  }
}

export function createImageElement(
  src: string,
  naturalW: number,
  naturalH: number,
  centerX: number,
  centerY: number,
): ImageElement {
  const maxSide = 480
  const ratio = Math.min(1, maxSide / Math.max(naturalW, naturalH || 1))
  const w = Math.max(24, Math.round(naturalW * ratio))
  const h = Math.max(24, Math.round((naturalH || naturalW) * ratio))
  return {
    id: uid(),
    type: 'image',
    x: Math.round(centerX - w / 2),
    y: Math.round(centerY - h / 2),
    w,
    h,
    rotation: 0,
    opacity: 1,
    src,
    radius: 0,
  }
}

export function cloneElement(el: Element, offset = 0): Element {
  return { ...el, id: uid(), x: el.x + offset, y: el.y + offset }
}

export function cloneElements(els: Element[], offset = 0): Element[] {
  const groups = new Map<string,string>()
  return els.map(el => {
    const copy = cloneElement(el,offset)
    if (el.groupPath) copy.groupPath = el.groupPath.filter(id=>els.some(other=>other!==el && other.groupPath?.includes(id))).map(id=>{
      if (!groups.has(id)) groups.set(id,uid())
      return groups.get(id)!
    })
    if(el.groupNames) {
      copy.groupNames={}
      for(const [id,name] of Object.entries(el.groupNames)) {
        const key=groups.get(id)
        if(key && copy.groupPath?.includes(key)) copy.groupNames[key]=name+(offset && key===copy.groupPath[0] ? ' 副本' : '')
      }
    }
    if(offset && el.layerName && !copy.groupPath?.length) copy.layerName=el.layerName+' 副本'
    if(el.groupLocks?.length) copy.groupLocks=el.groupLocks.map(id=>groups.get(id)!).filter(Boolean)
    return copy
  })
}

export function createStarterDoc(): Doc {
  const badgeX = 120
  const badgeY = 148

  const title = createTextElement(114, 216, 'Design,\nwithout the noise.', {
    fontSize: 76,
    fontWeight: 700,
    color: '#111827',
    lineHeight: 1.06,
  })
  const subtitle = createTextElement(
    120,
    410,
    'Drag to move. Pull a corner to scale.\nDouble-click to edit.',
    { fontSize: 21, fontWeight: 400, color: '#6B7280', lineHeight: 1.55 },
  )
  const badgeText = createTextElement(badgeX + 18, badgeY + 9, 'CANVAS STUDIO', {
    fontSize: 12,
    fontWeight: 600,
    color: '#3D5AFE',
    lineHeight: 1.2,
  })

  const elements: Element[] = [
    createEllipseElement(900, 110, 310, 310, { fill: '#C7D2FE', opacity: 0.9 }),
    createEllipseElement(790, 340, 270, 270, { fill: '#E0E7FF', opacity: 0.85 }),
    createEllipseElement(990, 480, 96, 96, { fill: '#3D5AFE', opacity: 1 }),
    createRectElement(badgeX, badgeY, 168, 34, {
      fill: '#EEF2FF',
      stroke: '#C7D2FE',
      strokeWidth: 1,
      radius: 17,
    }),
    badgeText,
    title,
    subtitle,
  ]

  return {
    version: 1,
    name: '',
    artboard: { w: 1280, h: 800 },
    elements,
  }
}

export function elementLabel(el: Element): string {
  switch (el.type) {
    case 'rect':
      return 'Rectangle'
    case 'ellipse':
      return 'Ellipse'
    case 'text':
      return 'Text'
    case 'image':
      return 'Image'
    default:
      return 'Element'
  }
}
