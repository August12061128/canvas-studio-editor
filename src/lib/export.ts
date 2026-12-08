import type { Doc, Element, ImageElement, TextElement } from '../types'
import { FONT_FAMILY } from './elements'

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.arcTo(x + w, y, x + w, y + radius, radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius)
  ctx.lineTo(x + radius, y + h)
  ctx.arcTo(x, y + h, x, y + h - radius, radius)
  ctx.lineTo(x, y + radius)
  ctx.arcTo(x, y, x + radius, y, radius)
  ctx.closePath()
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const sw = w / scale
  const sh = h / scale
  const sx = (img.naturalWidth - sw) / 2
  const sy = (img.naturalHeight - sh) / 2
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h)
}

function drawText(ctx: CanvasRenderingContext2D, el: TextElement) {
  ctx.font = `${el.fontWeight} ${el.fontSize}px ${el.fontFamily || FONT_FAMILY}`
  ctx.fillStyle = el.color
  ctx.textBaseline = 'top'
  ctx.textAlign = el.align === 'center' ? 'center' : el.align === 'right' ? 'right' : 'left'
  const x = el.align === 'center' ? el.w / 2 : el.align === 'right' ? el.w : 0
  const lh = el.fontSize * el.lineHeight
  const lines = el.text.split('\n')
  lines.forEach((line, i) => {
    const y = (lh - el.fontSize) / 2 + el.fontSize * 0.05 + i * lh
    ctx.fillText(line, x, y)
  })
}

async function drawElement(ctx: CanvasRenderingContext2D, el: Element, images: Map<string, HTMLImageElement>) {
  if (el.hidden) return
  const cx = el.w / 2
  const cy = el.h / 2
  ctx.save()
  ctx.globalAlpha = el.opacity
  ctx.translate(el.x + cx, el.y + cy)
  ctx.rotate((el.rotation * Math.PI) / 180)
  ctx.translate(-el.w / 2, -el.h / 2)

  if (el.type === 'rect') {
    roundRectPath(ctx, 0, 0, el.w, el.h, el.radius)
    ctx.fillStyle = el.fill
    ctx.fill()
    if (el.strokeWidth > 0) {
      ctx.lineWidth = el.strokeWidth
      ctx.strokeStyle = el.stroke
      ctx.stroke()
    }
  } else if (el.type === 'ellipse') {
    ctx.beginPath()
    ctx.ellipse(cx, cy, el.w / 2, el.h / 2, 0, 0, Math.PI * 2)
    ctx.fillStyle = el.fill
    ctx.fill()
    if (el.strokeWidth > 0) {
      ctx.lineWidth = el.strokeWidth
      ctx.strokeStyle = el.stroke
      ctx.stroke()
    }
  } else if (el.type === 'image') {
    const img = images.get((el as ImageElement).src)
    if (img) {
      ctx.save()
      roundRectPath(ctx, 0, 0, el.w, el.h, el.radius)
      ctx.clip()
      drawImageCover(ctx, img, el.w, el.h)
      ctx.restore()
    }
  } else if (el.type === 'text') {
    drawText(ctx, el)
  }
  ctx.restore()
}

export async function renderDocToCanvas(doc: Doc, scale = 2): Promise<HTMLCanvasElement> {
  await document.fonts?.ready?.catch?.(() => undefined)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(doc.artboard.w * scale)
  canvas.height = Math.round(doc.artboard.h * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.scale(scale, scale)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, doc.artboard.w, doc.artboard.h)

  const images = new Map<string, HTMLImageElement>()
  for (const el of doc.elements) {
    if (el.type === 'image' && !images.has(el.src)) {
      try {
        images.set(el.src, await loadImage(el.src))
      } catch {
        /* skip broken image */
      }
    }
  }

  for (const el of doc.elements) {
    await drawElement(ctx, el, images)
  }
  return canvas
}

export async function exportPngBlob(doc: Doc): Promise<Blob> {
  const canvas = await renderDocToCanvas(doc, 2)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Export failed'))
    }, 'image/png')
  })
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function safeFilename(name: string, fallback = 'design'): string {
  const cleaned = name.trim().replace(/[\\/:*?"<>|]+/g, '-')
  return cleaned || fallback
}

export async function exportPng(doc: Doc) {
  const blob = await exportPngBlob(doc)
  downloadBlob(blob, `${safeFilename(doc.name)}.png`)
}

export function exportJson(doc: Doc) {
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' })
  downloadBlob(blob, `${safeFilename(doc.name)}.json`)
}
