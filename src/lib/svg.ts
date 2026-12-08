import type { Element, TextElement } from '../types'
import { FONT_FAMILY } from './elements'

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function renderText(el: TextElement): string {
  const lines = el.text.split('\n')
  const lh = el.fontSize * el.lineHeight
  const anchor = el.align === 'center' ? 'middle' : el.align === 'right' ? 'end' : 'start'
  const x = el.align === 'center' ? el.x + el.w / 2 : el.align === 'right' ? el.x + el.w : el.x
  const fontFamily = (el.fontFamily || FONT_FAMILY).replace(/"/g, "'")
  return lines
    .map((line, i) => {
      const y = el.y + (lh - el.fontSize) / 2 + el.fontSize * 0.8 + i * lh
      return `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-family="${escapeXml(
        fontFamily,
      )}" font-size="${el.fontSize}" font-weight="${el.fontWeight}" fill="${escapeXml(el.color)}" text-anchor="${anchor}" xml:space="preserve">${escapeXml(
        line,
      )}</text>`
    })
    .join('')
}

export function elementToSvg(el: Element, index = 0): string {
  const c = { x: el.x + el.w / 2, y: el.y + el.h / 2 }
  const transform = el.rotation ? ` transform="rotate(${el.rotation} ${c.x} ${c.y})"` : ''
  const opacity = el.opacity !== 1 ? ` opacity="${el.opacity}"` : ''
  const stroke =
    'strokeWidth' in el && el.strokeWidth > 0
      ? ` stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}"`
      : ' stroke="none"'
  switch (el.type) {
    case 'rect':
      return `<rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" rx="${el.radius}" fill="${escapeXml(el.fill)}"${stroke}${opacity}${transform}/>`
    case 'ellipse':
      return `<ellipse cx="${c.x}" cy="${c.y}" rx="${el.w / 2}" ry="${el.h / 2}" fill="${escapeXml(el.fill)}"${stroke}${opacity}${transform}/>`
    case 'image':
      const clip = el.radius ? `<defs><clipPath id="crop-${index}"><rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" rx="${el.radius}"/></clipPath></defs>` : ''
      return `${clip}<image${el.radius ? ` clip-path="url(#crop-${index})"` : ''} href="${escapeXml(el.src)}" x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" preserveAspectRatio="xMidYMid slice"${opacity}${transform}/>`
    case 'text':
      return `<g${opacity}${transform}>${renderText(el)}</g>`
    default:
      return ''
  }
}

export function elementsToSvg(
  elements: Element[],
  w: number,
  h: number,
  background = '#ffffff',
): string {
  const body = elements.filter(el => !el.hidden).map(elementToSvg).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${background}"/>${body}</svg>`
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function templateCover(elements: Element[], w: number, h: number): string {
  return svgDataUrl(elementsToSvg(elements, w, h))
}
