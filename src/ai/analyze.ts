import type { AiAttachment, Element } from '../types'
import { isValidDoc } from '../store'
import { templateCover } from '../lib/svg'

export type FileErrorCode = 'tooLarge' | 'unsupported' | 'failed' | 'tooMany'

export interface FileError {
  code: FileErrorCode
  name: string
  limit?: number
}

export interface FileBatchResult {
  attachments: AiAttachment[]
  errors: FileError[]
}

const MAX_FILES = 3
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const MAX_JSON_BYTES = 3 * 1024 * 1024
const MAX_TEXT_BYTES = 2 * 1024 * 1024
const FULL_SIDE = 960
const THUMB_SIDE = 320

function uid() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('read failed'))
    }
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('decode failed'))
    img.src = src
  })
}

function drawScaled(img: HTMLImageElement, maxSide: number, type: string): string {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight || 1))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  if (type === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, w, h)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  return canvas.toDataURL(type, type === 'image/jpeg' ? 0.9 : 0.84)
}

function analyzePixels(img: HTMLImageElement): {
  palette: string[]
  brightness: number
  saturation: number
} {
  const size = 40
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return { palette: [], brightness: 0.5, saturation: 0.3 }
  ctx.drawImage(img, 0, 0, size, size)
  const data = ctx.getImageData(0, 0, size, size).data
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>()
  let totalR = 0
  let totalG = 0
  let totalB = 0
  let totalSat = 0
  let pixels = 0
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a < 128) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    totalR += r
    totalG += g
    totalB += b
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    totalSat += max === 0 ? 0 : (max - min) / max
    pixels += 1
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    const bucket = buckets.get(key)
    if (bucket) {
      bucket.count += 1
      bucket.r += r
      bucket.g += g
      bucket.b += b
    } else {
      buckets.set(key, { count: 1, r, g, b })
    }
  }
  if (!pixels) return { palette: [], brightness: 0.5, saturation: 0.3 }
  const toHex = (r: number, g: number, b: number) =>
    `#${[r, g, b]
      .map((n) => Math.round(n).toString(16).padStart(2, '0'))
      .join('')}`.toUpperCase()
  const sorted = [...buckets.values()]
    .map((b) => ({
      count: b.count,
      hex: toHex(b.r / b.count, b.g / b.count, b.b / b.count),
      lum: (0.2126 * (b.r / b.count) + 0.7152 * (b.g / b.count) + 0.0722 * (b.b / b.count)) / 255,
    }))
    .sort((a, b) => b.count - a.count)
  const distinct: string[] = []
  const candidates = [
    ...sorted.filter((c) => c.lum > 0.05 && c.lum < 0.97),
    ...sorted,
  ]
  for (const candidate of candidates) {
    if (distinct.length >= 5) break
    if (distinct.some((c) => colorDistance(c, candidate.hex) < 42)) continue
    distinct.push(candidate.hex)
  }
  const brightness =
    (0.2126 * (totalR / pixels) + 0.7152 * (totalG / pixels) + 0.0722 * (totalB / pixels)) / 255
  return {
    palette: distinct,
    brightness,
    saturation: totalSat / pixels,
  }
}

function colorDistance(a: string, b: string): number {
  const parse = (hex: string) => {
    const n = parseInt(hex.replace('#', ''), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const [r1, g1, b1] = parse(a)
  const [r2, g2, b2] = parse(b)
  return Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2)
}

async function imageAttachment(file: File): Promise<AiAttachment> {
  if (file.size > MAX_IMAGE_BYTES) throw new Error('tooLarge')
  const dataUrl = await readDataUrl(file)
  const img = await loadImage(dataUrl)
  if (!img.naturalWidth || !img.naturalHeight) throw new Error('failed')
  const outputType = file.type === 'image/svg+xml' ? 'image/png' : 'image/webp'
  let full = dataUrl
  let thumb = dataUrl
  try {
    full = drawScaled(img, FULL_SIDE, outputType)
    thumb = drawScaled(img, THUMB_SIDE, 'image/webp')
  } catch {
    /* keep original data url */
  }
  const analysis = analyzePixels(img)
  return {
    id: uid(),
    kind: 'image',
    name: file.name || 'image',
    dataUrl: full,
    thumbUrl: thumb,
    width: img.naturalWidth,
    height: img.naturalHeight,
    palette: analysis.palette,
  }
}

function sanitizeElements(value: unknown): Element[] {
  if (!Array.isArray(value)) return []
  const allowed = new Set(['rect', 'ellipse', 'text', 'image'])
  return value
    .filter((el): el is Element => {
      if (!el || typeof el !== 'object') return false
      const item = el as Record<string, unknown>
      return (
        typeof item.type === 'string' &&
        allowed.has(item.type) &&
        typeof item.x === 'number' &&
        typeof item.y === 'number' &&
        typeof item.w === 'number' &&
        typeof item.h === 'number'
      )
    })
    .slice(0, 400)
    .map((el) => ({ ...el }))
}

async function jsonAttachment(file: File): Promise<AiAttachment> {
  if (file.size > MAX_JSON_BYTES) throw new Error('tooLarge')
  const text = await file.text()
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('failed')
  }
  if (!isValidDoc(parsed)) throw new Error('failed')
  const elements = sanitizeElements(parsed.elements)
  if (!elements.length) throw new Error('failed')
  const artboard = {
    w: Math.max(320, Math.min(3000, Math.round(parsed.artboard.w))),
    h: Math.max(320, Math.min(3000, Math.round(parsed.artboard.h))),
  }
  return {
    id: uid(),
    kind: 'json',
    name: file.name || 'design.json',
    width: artboard.w,
    height: artboard.h,
    elements,
    artboard,
    thumbUrl: templateCover(elements, artboard.w, artboard.h),
  }
}

async function textAttachment(file: File): Promise<AiAttachment> {
  if (file.size > MAX_TEXT_BYTES) throw new Error('tooLarge')
  const text = (await file.text()).trim()
  if (!text) throw new Error('failed')
  return {
    id: uid(),
    kind: 'text',
    name: file.name || 'notes.txt',
    text: text.slice(0, 4000),
  }
}

export async function processAiFiles(files: File[]): Promise<FileBatchResult> {
  const attachments: AiAttachment[] = []
  const errors: FileError[] = []
  const accepted = files.slice(0, MAX_FILES)
  if (files.length > MAX_FILES) {
    errors.push({ code: 'tooMany', name: `${files.length - MAX_FILES} files` })
  }
  for (const file of accepted) {
    try {
      const lower = file.name.toLowerCase()
      if (file.type.startsWith('image/')) {
        attachments.push(await imageAttachment(file))
      } else if (file.type === 'application/json' || lower.endsWith('.json')) {
        attachments.push(await jsonAttachment(file))
      } else if (
        file.type.startsWith('text/') ||
        lower.endsWith('.txt') ||
        lower.endsWith('.md') ||
        lower.endsWith('.markdown')
      ) {
        attachments.push(await textAttachment(file))
      } else {
        errors.push({ code: 'unsupported', name: file.name })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'failed'
      if (message === 'tooLarge') {
        const limit =
          file.type.startsWith('image/') ? 10 : file.type === 'application/json' ? 3 : 2
        errors.push({ code: 'tooLarge', name: file.name, limit })
      } else {
        errors.push({ code: 'failed', name: file.name })
      }
    }
  }
  return { attachments, errors }
}
