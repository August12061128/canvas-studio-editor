import type { Artboard, Element } from '../types'

export interface Point {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const MIN_SIZE = 8

export const deg2rad = (d: number) => (d * Math.PI) / 180

export function rotatePoint(p: Point, c: Point, deg: number): Point {
  const r = deg2rad(deg)
  const cos = Math.cos(r)
  const sin = Math.sin(r)
  const dx = p.x - c.x
  const dy = p.y - c.y
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos }
}

export function centerOf(el: { x: number; y: number; w: number; h: number }): Point {
  return { x: el.x + el.w / 2, y: el.y + el.h / 2 }
}

export function elementCorners(el: Element): Point[] {
  const c = centerOf(el)
  const pts: Point[] = [
    { x: el.x, y: el.y },
    { x: el.x + el.w, y: el.y },
    { x: el.x + el.w, y: el.y + el.h },
    { x: el.x, y: el.y + el.h },
  ]
  return pts.map((p) => rotatePoint(p, c, el.rotation))
}

export function aabbOfPoints(pts: Point[]): Rect {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of pts) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

export function elementAABB(el: Element): Rect {
  if (!el.rotation) return { x: el.x, y: el.y, w: el.w, h: el.h }
  return aabbOfPoints(elementCorners(el))
}

export function selectionAABB(elements: Element[]): Rect | null {
  if (!elements.length) return null
  const pts: Point[] = []
  for (const el of elements) {
    if (!el.rotation) {
      if (pts.length === 0) {
        pts.push({ x: el.x, y: el.y })
      }
      pts.push({ x: el.x + el.w, y: el.y }, { x: el.x + el.w, y: el.y + el.h }, { x: el.x, y: el.y + el.h })
    } else {
      pts.push(...elementCorners(el))
    }
  }
  return aabbOfPoints(pts)
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

export const CORNER_HANDLES: Handle[] = ['nw', 'ne', 'se', 'sw']
export const ALL_HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

export function oppositeHandle(h: Handle): Handle {
  switch (h) {
    case 'nw':
      return 'se'
    case 'n':
      return 's'
    case 'ne':
      return 'sw'
    case 'e':
      return 'w'
    case 'se':
      return 'nw'
    case 's':
      return 'n'
    case 'sw':
      return 'ne'
    case 'w':
      return 'e'
  }
}

export function handlePoints(el: Element): Record<Handle, Point> {
  const c = centerOf(el)
  const local: Record<Handle, Point> = {
    nw: { x: el.x, y: el.y },
    n: { x: el.x + el.w / 2, y: el.y },
    ne: { x: el.x + el.w, y: el.y },
    e: { x: el.x + el.w, y: el.y + el.h / 2 },
    se: { x: el.x + el.w, y: el.y + el.h },
    s: { x: el.x + el.w / 2, y: el.y + el.h },
    sw: { x: el.x, y: el.y + el.h },
    w: { x: el.x, y: el.y + el.h / 2 },
  }
  const out = {} as Record<Handle, Point>
  for (const key of Object.keys(local) as Handle[]) {
    out[key] = rotatePoint(local[key], c, el.rotation)
  }
  return out
}

export function normalizeAngle(deg: number): number {
  const n = ((deg % 360) + 360) % 360
  return Math.round(n * 10) / 10
}

export function scaleElementFromHandle(
  start: Element,
  handle: Handle,
  pointer: Point,
  uniform: boolean,
): Element {
  const rad = deg2rad(start.rotation)
  const u = { x: Math.cos(rad), y: Math.sin(rad) }
  const v = { x: -Math.sin(rad), y: Math.cos(rad) }
  const anchor = handlePoints(start)[oppositeHandle(handle)]
  const d = { x: pointer.x - anchor.x, y: pointer.y - anchor.y }
  const du = d.x * u.x + d.y * u.y
  const dv = d.x * v.x + d.y * v.y

  const signU = handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0
  const signV = handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0

  let w = start.w
  let h = start.h
  const isCorner = signU !== 0 && signV !== 0

  if (isCorner) {
    w = Math.max(MIN_SIZE, du * signU)
    h = Math.max(MIN_SIZE, dv * signV)
    if (uniform) {
      const s = Math.max(w / start.w, h / start.h)
      w = start.w * s
      h = start.h * s
    }
  } else if (signU !== 0) {
    w = Math.max(MIN_SIZE, du * signU)
  } else if (signV !== 0) {
    h = Math.max(MIN_SIZE, dv * signV)
  }

  const cx = anchor.x + (signU * w * 0.5) * u.x + (signV * h * 0.5) * v.x
  const cy = anchor.y + (signU * w * 0.5) * u.y + (signV * h * 0.5) * v.y

  return { ...start, x: cx - w / 2, y: cy - h / 2, w, h }
}

export function scaleElementsInBox(
  starts: Element[],
  box: Rect,
  handle: Handle,
  pointer: Point,
): Element[] {
  const anchor: Point =
    handle === 'nw'
      ? { x: box.x + box.w, y: box.y + box.h }
      : handle === 'ne'
        ? { x: box.x, y: box.y + box.h }
        : handle === 'se'
          ? { x: box.x, y: box.y }
          : { x: box.x + box.w, y: box.y }

  const signX = handle === 'nw' || handle === 'sw' ? -1 : 1
  const signY = handle === 'nw' || handle === 'ne' ? -1 : 1
  const dx = (pointer.x - anchor.x) * signX
  const dy = (pointer.y - anchor.y) * signY
  let s = Math.max(dx / Math.max(box.w, 0.001), dy / Math.max(box.h, 0.001))
  s = Math.max(s, 0.01)
  let minDim = Infinity
  for (const el of starts) minDim = Math.min(minDim, el.w, el.h)
  if (minDim * s < MIN_SIZE) s = MIN_SIZE / Math.max(minDim, 0.001)

  return starts.map((el) => {
    const c = centerOf(el)
    const nc = {
      x: anchor.x + (c.x - anchor.x) * s,
      y: anchor.y + (c.y - anchor.y) * s,
    }
    const w = Math.max(MIN_SIZE, el.w * s)
    const h = Math.max(MIN_SIZE, el.h * s)
    return { ...el, w, h, x: nc.x - w / 2, y: nc.y - h / 2 }
  })
}

export function rotateElementsAround(
  starts: Element[],
  groupCenter: Point,
  deltaDeg: number,
  snap15: boolean,
): Element[] {
  const d = snap15 ? Math.round(deltaDeg / 15) * 15 : deltaDeg
  return starts.map((el) => {
    const c = centerOf(el)
    const nc = groupCenter ? rotatePoint(c, groupCenter, d) : c
    return {
      ...el,
      rotation: normalizeAngle(el.rotation + d),
      x: nc.x - el.w / 2,
      y: nc.y - el.h / 2,
    }
  })
}

export interface SnapResult {
  dx: number
  dy: number
  guidesX: number[]
  guidesY: number[]
}

function snapAxis(
  lines: number[],
  targets: number[],
  threshold: number,
): { offset: number; guides: number[] } | null {
  let best: { offset: number; guides: number[] } | null = null
  for (const m of lines) {
    for (const t of targets) {
      const off = t - m
      if (Math.abs(off) > threshold) continue
      if (!best || Math.abs(off) < Math.abs(best.offset) - 1e-6) {
        best = { offset: off, guides: [t] }
      } else if (best && Math.abs(off - best.offset) < 0.5) {
        if (!best.guides.includes(t)) best.guides.push(t)
      }
    }
  }
  return best
}

export function computeSnap(
  moving: Rect,
  others: Rect[],
  artboard: Artboard,
  threshold: number,
): SnapResult {
  const movingX = [moving.x, moving.x + moving.w / 2, moving.x + moving.w]
  const movingY = [moving.y, moving.y + moving.h / 2, moving.y + moving.h]

  const targetX: number[] = [0, artboard.w / 2, artboard.w]
  const targetY: number[] = [0, artboard.h / 2, artboard.h]
  for (const r of others) {
    targetX.push(r.x, r.x + r.w / 2, r.x + r.w)
    targetY.push(r.y, r.y + r.h / 2, r.y + r.h)
  }
  const uniq = (arr: number[]) => Array.from(new Set(arr.map((n) => Math.round(n * 100) / 100)))

  const snapX = snapAxis(movingX, uniq(targetX), threshold)
  const snapY = snapAxis(movingY, uniq(targetY), threshold)
  return {
    dx: snapX ? snapX.offset : 0,
    dy: snapY ? snapY.offset : 0,
    guidesX: snapX ? snapX.guides : [],
    guidesY: snapY ? snapY.guides : [],
  }
}

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}
