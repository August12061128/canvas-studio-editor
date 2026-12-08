import { useSuite, usePageSwitch } from '../lib/suite'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import {
  addElement, addImageElement,
  captureSnapshot,
  commitElements,
  deleteSelection,
  dismissHint,
  duplicateSelection,
  fitViewport,
  getState,
  marqueeSelection,
  openSheet,
  otherElementsRects,
  recordHistory,
  reorderSelection,
  selectedElements,
  setCanvasSize,
  setElementsTransient,
  setMultiSelectMode,
  setSelection,
  setViewportTransform,
  snapMove,
  startEditing,
  stopEditing,
  toggleSelection,
  useStore,
  zoomTo100,
} from '../store'
import type { Element, Snapshot } from '../types'
import {
  clamp,
  centerOf,
  rotateElementsAround,
  scaleElementFromHandle,
  scaleElementsInBox,
  selectionAABB,
  type Handle,
  type Rect,
} from '../lib/geometry'
import { fitTextElement } from '../lib/elements'
import { ElementView } from './ElementView'
import { SelectionOverlay } from './SelectionOverlay'
import { ReferencePanel } from './ReferencePanel'
import { Icon } from './Icons'
import { IconButton } from './ui'

type Vec = { x: number; y: number }

type Gesture =
  | {
      kind: 'pan'
      pointerId: number
      startCX: number
      startCY: number
      startTx: number
      startTy: number
      startScale: number
      moved: boolean
      touch: boolean
    }
  | {
      kind: 'move'
      pointerId: number
      startWorld: Vec
      starts: Element[]
      others: Rect[]
      before: Snapshot
      moved: boolean
      targetId: string
    }
  | {
      kind: 'scale'
      pointerId: number
      handle: Handle
      starts: Element[]
      box: Rect
      multi: boolean
      before: Snapshot
      startWorld: Vec
      moved: boolean
    }
  | {
      kind: 'rotate'
      pointerId: number
      starts: Element[]
      center: Vec
      startDeg: number
      before: Snapshot
      startWorld: Vec
      moved: boolean
    }
  | {
      kind: 'marquee'
      pointerId: number
      start: Vec
      additive: boolean
      moved: boolean
    }
  | {
      kind: 'pinch'
      ids: [number, number]
      startDist: number
      startScale: number
      worldMid: Vec
    }

function normalizeRect(a: Vec, b: Vec): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  }
}

export function Canvas({ showToolbar }: { showToolbar: boolean }) {
  const { t } = useT()
  const elements = useStore((s) => s.doc.elements)
  const selection = useStore((s) => s.selection)
  const viewport = useStore((s) => s.viewport)
  const artboard = useStore((s) => s.doc.artboard)
  const editingId = useStore((s) => s.ui.editingId)
  const showHint = useStore((s) => s.ui.showHelpHint)
  const multiMode = useStore((s) => s.ui.multiSelectMode)

  const containerRef = useRef<HTMLDivElement>(null)
  const gestureRef = useRef<Gesture | null>(null)
  const pointersRef = useRef<Map<number, Vec>>(new Map())
  const [hand,setHand] = useState(false)
  const upload = useRef<HTMLInputElement>(null)
  const zhUI = useStore(s => s.locale === 'zh-CN')
  const spaceRef = useRef(false)
  const longPressRef = useRef<number | null>(null)
  const lastTapRef = useRef<{ id: string; time: number } | null>(null)
  const initialized = useRef(false)
  const autoFit = useRef(true)

  const [guides, setGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] })
  const [marquee, setMarquee] = useState<Rect | null>(null)
  const [spaceDown, setSpaceDown] = useState(false)

  const selected = elements.filter((e) => selection.includes(e.id))

  const toWorld = useCallback((clientX: number, clientY: number): Vec => {
    const rect = containerRef.current?.getBoundingClientRect()
    const vp = getState().viewport
    if (!rect) return { x: 0, y: 0 }
    return {
      x: (clientX - rect.left - vp.tx) / vp.scale,
      y: (clientY - rect.top - vp.ty) / vp.scale,
    }
  }, [])

  const applyNext = useCallback((next: Element[]) => {
    const map = new Map(next.map((e) => [e.id, e]))
    const current = getState().doc.elements
    setElementsTransient(current.map((e) => map.get(e.id) ?? e))
  }, [])

  const clearTemporary = useCallback(() => {
    setGuides({ x: [], y: [] })
    setMarquee(null)
  }, [])

  const finishEdit = useCallback((save: boolean, text: string) => {
    const s = getState()
    const id = s.ui.editingId
    if (!id) return
    const el = s.doc.elements.find((e) => e.id === id)
    if (!el || el.type !== 'text') {
      stopEditing()
      return
    }
    if (!save) {
      stopEditing()
      return
    }
    const value = text.replace(/ /g, ' ')
    if (!value.trim()) {
      commitElements(
        s.doc.elements.filter((e) => e.id !== id),
        s.selection.filter((x) => x !== id),
      )
      return
    }
    const next = fitTextElement({ ...el, text: value })
    if (next.text === el.text && next.w === el.w && next.h === el.h) {
      stopEditing()
      return
    }
    commitElements(
      s.doc.elements.map((e) => (e.id === id ? next : e)),
      s.selection,
    )
  }, [])

  // measure + initial fit
  useEffect(() => {
    const node = containerRef.current
    if (!node) return
    const measure = () => {
      const w = node.clientWidth
      const h = node.clientHeight
      setCanvasSize(w, h)
      if (w > 0 && h > 0 && (!initialized.current || autoFit.current)) {
        initialized.current = true
        fitViewport()
      }
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(node)
    return () => ro.disconnect()
  }, [])

  // wheel zoom / shift wheel pan
  useEffect(() => {
    const node = containerRef.current
    if (!node) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      autoFit.current = false
      const vp = getState().viewport
      if (e.shiftKey && !e.ctrlKey && !e.metaKey) {
        setViewportTransform(vp.scale, vp.tx - e.deltaY, vp.ty)
        return
      }
      const rect = node.getBoundingClientRect()
      const px = e.clientX - rect.left
      const py = e.clientY - rect.top
      const factor = Math.exp(-e.deltaY * 0.0015)
      const nextScale = clamp(vp.scale * factor, 0.1, 8)
      const wx = (px - vp.tx) / vp.scale
      const wy = (py - vp.ty) / vp.scale
      setViewportTransform(nextScale, px - wx * nextScale, py - wy * nextScale)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [])

  // space to pan
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      const el = target as HTMLElement | null
      return (
        !!el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      )
    }
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTyping(e.target)) {
        e.preventDefault()
        if (!spaceRef.current) {
          spaceRef.current = true
          setSpaceDown(true)
        }
      }
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceRef.current = false
        setSpaceDown(false)
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  useEffect(() => {
    if (!showHint) return
    const timer = window.setTimeout(() => dismissHint(), 8000)
    return () => window.clearTimeout(timer)
  }, [showHint])

  const startPinch = () => {
    autoFit.current = false
    const g = gestureRef.current
    if (g && (g.kind === 'move' || g.kind === 'scale' || g.kind === 'rotate') && g.moved) {
      recordHistory(g.before)
    }
    gestureRef.current = null
    clearTemporary()
    const ids = Array.from(pointersRef.current.keys()).slice(0, 2) as [number, number]
    const a = pointersRef.current.get(ids[0])
    const b = pointersRef.current.get(ids[1])
    const rect = containerRef.current?.getBoundingClientRect()
    if (!a || !b || !rect) return
    const mid = { x: (a.x + b.x) / 2 - rect.left, y: (a.y + b.y) / 2 - rect.top }
    const vp = getState().viewport
    gestureRef.current = {
      kind: 'pinch',
      ids,
      startDist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      startScale: vp.scale,
      worldMid: { x: (mid.x - vp.tx) / vp.scale, y: (mid.y - vp.ty) / vp.scale },
    }
  }

  const updatePinch = () => {
    const g = gestureRef.current
    if (!g || g.kind !== 'pinch') return
    const a = pointersRef.current.get(g.ids[0])
    const b = pointersRef.current.get(g.ids[1])
    const rect = containerRef.current?.getBoundingClientRect()
    if (!a || !b || !rect) return
    const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
    const mid = { x: (a.x + b.x) / 2 - rect.left, y: (a.y + b.y) / 2 - rect.top }
    const scale = clamp(g.startScale * (dist / g.startDist), 0.1, 8)
    setViewportTransform(
      scale,
      mid.x - g.worldMid.x * scale,
      mid.y - g.worldMid.y * scale,
    )
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement
    const state = getState()

    if (state.ui.editingId) {
      if (!target.closest('[data-editing]')) {
        const active = document.activeElement as HTMLElement | null
        if (active?.isContentEditable) active.blur()
      }
      return
    }
    if (target.closest('.canvas-ui')) return
    if (e.pointerType === 'mouse' && e.button === 2) return
    if (e.pointerType === 'mouse' && e.button === 1) e.preventDefault()

    const container = containerRef.current
    if (!container) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    try {
      container.setPointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }

    if (pointersRef.current.size === 2) {
      startPinch()
      return
    }
    if (pointersRef.current.size > 2) return

    const world = toWorld(e.clientX, e.clientY)
    const handleEl = target.closest('[data-handle]') as HTMLElement | null

    if (handleEl && !hand && !spaceRef.current) {
      const handle = handleEl.dataset.handle as Handle | 'rotate'
      const picked = selectedElements().filter((el) => !el.locked)
      if (!picked.length) return
      const before = captureSnapshot()
      if (handle === 'rotate') {
        const center =
          picked.length === 1
            ? centerOf(picked[0])
            : centerOf(selectionAABB(picked)!)
        const startDeg =
          (Math.atan2(world.y - center.y, world.x - center.x) * 180) / Math.PI
        gestureRef.current = {
          kind: 'rotate',
          pointerId: e.pointerId,
          starts: picked.map((el) => ({ ...el })),
          center,
          startDeg,
          before,
          startWorld: world,
          moved: false,
        }
      } else {
        const box = picked.length === 1 ? picked[0] : selectionAABB(picked)!
        gestureRef.current = {
          kind: 'scale',
          pointerId: e.pointerId,
          handle,
          starts: picked.map((el) => ({ ...el })),
          box: { ...box },
          multi: picked.length > 1,
          before,
          startWorld: world,
          moved: false,
        }
      }
      e.preventDefault()
      return
    }

    const elNode = target.closest('[data-element-id]') as HTMLElement | null
    if (elNode && !hand && !spaceRef.current) {
      let id = elNode.dataset.elementId!
      if (e.altKey) {
        const stack: string[] = []
        document.elementsFromPoint(e.clientX, e.clientY).forEach((n) => {
          const node = (n as HTMLElement).closest?.('[data-element-id]') as HTMLElement | null
          const found = node?.dataset.elementId
          if (found && !stack.includes(found)) stack.push(found)
        })
        const idx = stack.indexOf(id)
        if (idx >= 0 && stack.length > idx + 1) id = stack[idx + 1]
      }
      const elData = state.doc.elements.find((x) => x.id === id)
      if (!elData || elData.hidden) return

      if (state.ui.multiSelectMode || e.shiftKey) {
        toggleSelection(id)
      } else if (!state.selection.includes(id) || state.selection.length > 1) {
        setSelection([id])
      }

      const after = getState()
      if (!after.selection.includes(id)) return
      if (elData.locked) return

      const starts = selectedElements()
        .filter((el) => !el.locked)
        .map((el) => ({ ...el }))
      if (!starts.length) return
      const ids = new Set(starts.map((el) => el.id))
      gestureRef.current = {
        kind: 'move',
        pointerId: e.pointerId,
        startWorld: world,
        starts,
        others: otherElementsRects(ids),
        before: captureSnapshot(),
        moved: false,
        targetId: id,
      }

      if (e.pointerType === 'touch') {
        longPressRef.current = window.setTimeout(() => {
          longPressRef.current = null
          setMultiSelectMode(true)
          if (navigator.vibrate) navigator.vibrate(10)
        }, 420)
      }
      return
    }

    if (hand || spaceRef.current || e.button === 1 || e.pointerType === 'touch') {
      autoFit.current = false
      const vp = state.viewport
      gestureRef.current = {
        kind: 'pan',
        pointerId: e.pointerId,
        startCX: e.clientX,
        startCY: e.clientY,
        startTx: vp.tx,
        startTy: vp.ty,
        startScale: vp.scale,
        moved: false,
        touch: e.pointerType === 'touch',
      }
    } else {
      gestureRef.current = {
        kind: 'marquee',
        pointerId: e.pointerId,
        start: world,
        additive: e.shiftKey,
        moved: false,
      }
    }
    e.preventDefault()
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gestureRef.current
    if (!g) return

    if (g.kind === 'pinch') {
      updatePinch()
      return
    }
    if (g.pointerId !== e.pointerId) return

    const world = toWorld(e.clientX, e.clientY)

    if (longPressRef.current) {
      if (g.kind === 'move') {
        const dx = world.x - g.startWorld.x
        const dy = world.y - g.startWorld.y
        if (Math.hypot(dx, dy) > 6) {
          window.clearTimeout(longPressRef.current)
          longPressRef.current = null
        }
      }
    }

    if (g.kind === 'pan') {
      const dx = e.clientX - g.startCX
      const dy = e.clientY - g.startCY
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) g.moved = true
      setViewportTransform(g.startScale, g.startTx + dx, g.startTy + dy)
      return
    }

    if (g.kind === 'marquee') {
      const rect = normalizeRect(g.start, world)
      if (rect.w * viewport.scale > 4 || rect.h * viewport.scale > 4) g.moved = true
      setMarquee(rect)
      return
    }

    if (g.kind === 'move') {
      let dx = world.x - g.startWorld.x
      let dy = world.y - g.startWorld.y
      if (e.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0
        else dx = 0
      }
      let next = g.starts.map((el) => ({ ...el, x: el.x + dx, y: el.y + dy }))
      let nextGuides: { x: number[]; y: number[] } = { x: [], y: [] }
      if (!e.altKey) {
        const current = getState()
        const snapped = snapMove(
          g.starts,
          { x: dx, y: dy },
          g.others,
          current.doc.artboard,
          6 / current.viewport.scale,
        )
        next = snapped.elements
        nextGuides = { x: snapped.snap.guidesX, y: snapped.snap.guidesY }
      }
      applyNext(next)
      setGuides(nextGuides)
      if (Math.abs(dx) > 0.3 || Math.abs(dy) > 0.3) g.moved = true
      return
    }

    if (g.kind === 'scale') {
      let next: Element[]
      if (g.multi) {
        next = scaleElementsInBox(g.starts, g.box, g.handle, world)
      } else {
        const uniform = g.starts[0].type === 'text' ? true : !e.shiftKey
        next = [scaleElementFromHandle(g.starts[0], g.handle, world, uniform)]
      }
      next = next.map((el, i) => {
        const start = g.starts[i]
        if (el.type === 'text' && start && start.type === 'text' && start.w > 0) {
          const ratio = el.w / start.w
          return fitTextElement({
            ...el,
            fontSize: Math.max(6, Math.round(start.fontSize * ratio * 10) / 10),
          })
        }
        return el
      })
      applyNext(next)
      setGuides({ x: [], y: [] })
      if (Math.hypot(world.x - g.startWorld.x, world.y - g.startWorld.y) > 0.4) {
        g.moved = true
      }
      return
    }

    if (g.kind === 'rotate') {
      const deg = (Math.atan2(world.y - g.center.y, world.x - g.center.x) * 180) / Math.PI
      let delta = deg - g.startDeg
      while (delta > 180) delta -= 360
      while (delta < -180) delta += 360
      applyNext(rotateElementsAround(g.starts, g.center, delta, e.shiftKey))
      if (Math.hypot(world.x - g.startWorld.x, world.y - g.startWorld.y) > 0.4) {
        g.moved = true
      }
    }
  }

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (longPressRef.current) {
      window.clearTimeout(longPressRef.current)
      longPressRef.current = null
    }
    pointersRef.current.delete(e.pointerId)
    const g = gestureRef.current
    if (!g) return

    if (g.kind === 'pinch') {
      if (pointersRef.current.size < 2) {
        gestureRef.current = null
        clearTemporary()
      }
      return
    }
    if (g.pointerId !== e.pointerId) return

    if (g.kind === 'move' || g.kind === 'scale' || g.kind === 'rotate') {
      if (g.moved) {
        recordHistory(g.before)
        lastTapRef.current = null
      } else if (g.kind === 'move') {
        const el = getState().doc.elements.find((x) => x.id === g.targetId)
        if (el && el.type === 'text' && !el.locked && !el.hidden) {
          const now = performance.now()
          const last = lastTapRef.current
          if (last && last.id === el.id && now - last.time < 360) {
            lastTapRef.current = null
            setSelection([el.id])
            startEditing(el.id)
          } else {
            lastTapRef.current = { id: el.id, time: now }
          }
        }
      }
    } else if (g.kind === 'marquee') {
      if (g.moved) {
        const world = toWorld(e.clientX, e.clientY)
        marqueeSelection(normalizeRect(g.start, world), g.additive)
      } else {
        setSelection([])
        setMultiSelectMode(false)
      }
    } else if (g.kind === 'pan') {
      if (!g.moved && g.touch) {
        setSelection([])
        setMultiSelectMode(false)
      }
    }

    gestureRef.current = null
    clearTemporary()
    try {
      containerRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
  }

  const onPointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (longPressRef.current) {
      window.clearTimeout(longPressRef.current)
      longPressRef.current = null
    }
    pointersRef.current.delete(e.pointerId)
    const g = gestureRef.current
    if (g && (g.kind === 'move' || g.kind === 'scale' || g.kind === 'rotate')) {
      setElementsTransient(g.before.elements)
      setSelection(g.before.selection)
    }
    gestureRef.current = null
    clearTemporary()
  }

  const zoomBy = (factor: number) => {
    autoFit.current = false
    const s = getState()
    const { w, h } = s.canvasSize
    const vp = s.viewport
    if (!w || !h) return
    const px = w / 2
    const py = h / 2
    const next = clamp(vp.scale * factor, 0.1, 8)
    const wx = (px - vp.tx) / vp.scale
    const wy = (py - vp.ty) / vp.scale
    setViewportTransform(next, px - wx * next, py - wy * next)
  }

  const marqueeStyle = marquee
    ? {
        left: marquee.x * viewport.scale + viewport.tx,
        top: marquee.y * viewport.scale + viewport.ty,
        width: marquee.w * viewport.scale,
        height: marquee.h * viewport.scale,
      }
    : null

  return (
    <div
      ref={containerRef}
      className={`canvas ${hand || spaceDown ? 'space-pan' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="world"
        style={{
          transform: `translate(${viewport.tx}px, ${viewport.ty}px) scale(${viewport.scale})`,
        }}
      >
        <div
          className="artboard-clip"
          style={{ width: artboard.w, height: artboard.h }}
        >
          <div
            className="artboard"
            style={{ width: artboard.w, height: artboard.h }}
          />
          {elements.map((el) => (
            <ElementView
              key={el.id}
              el={el}
              editing={editingId === el.id}
              onFinishEdit={finishEdit}
            />
          ))}
        </div>
      </div>

      <SelectionOverlay selected={selected} viewport={viewport} />

      {marqueeStyle && <div className="marquee" style={marqueeStyle} />}

      {guides.x.map((x) => (
        <div
          key={`gx-${x}`}
          className="guide guide-v"
          style={{
            left: x * viewport.scale + viewport.tx,
            top: viewport.ty,
            height: artboard.h * viewport.scale,
          }}
        />
      ))}
      {guides.y.map((y) => (
        <div
          key={`gy-${y}`}
          className="guide guide-h"
          style={{
            top: y * viewport.scale + viewport.ty,
            left: viewport.tx,
            width: artboard.w * viewport.scale,
          }}
        />
      ))}

      {elements.length === 0 && (
        <div className="canvas-empty canvas-ui">
          <div className="empty-icon">
            <Icon name="sparkle" size={26} />
          </div>
          <h3>{t('empty.title')}</h3>
          <p>{t('empty.desc')}</p>
          <button className="primary-btn" onClick={() => openSheet('add')}>
            <Icon name="plus" size={16} />
            {t('empty.add')}
          </button>
        </div>
      )}

      {showHint && !multiMode && elements.length > 0 && (
        <div className="canvas-hint canvas-ui">
          <span>{t('canvas.hint')}</span>
          <button className="hint-dismiss" onClick={dismissHint}>
            {t('hint.dismiss')}
          </button>
        </div>
      )}

      {multiMode && (
        <div className="multi-hint canvas-ui">
          <span className="multi-dot" />
          <div>
            <strong>{t('canvas.multiMode')}</strong>
            <span>{t('canvas.multiHint')}</span>
          </div>
          <button className="ghost-btn small" onClick={() => setMultiSelectMode(false)}>
            {t('common.done')}
          </button>
        </div>
      )}

      <div className="studio-tools canvas-ui" onPointerDown={e=>e.stopPropagation()}>
        <button aria-pressed={!hand} title={zhUI?'选择':'Select'} onClick={()=>setHand(false)}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 3l16 10-7 1-4 7z"/></svg></button>
        <button aria-pressed={hand} title={zhUI?'平移画布':'Pan'} onClick={()=>setHand(!hand)}><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round"><path d="M7 12V5a1.5 1.5 0 013 0v6-8a1.5 1.5 0 013 0v8-6a1.5 1.5 0 013 0v7-4a1.5 1.5 0 013 0v7a7 7 0 01-12 5l-5-7q0-3 3-1l2 2z"/></svg></button>
        {(['rect','ellipse','text','image'] as const).map(k=><button key={k} title={t(`element.${k}`)} onClick={()=>{setHand(false); if(k==='image') upload.current?.click();else addElement(k)}}><Icon name={k} size={17}/></button>)}
        <input type="file" hidden accept="image/*" ref={upload} onChange={e=>{
          const file=e.target.files?.[0];e.target.value='';if(!file)return
          const reader=new FileReader()
          reader.onload=()=>{const img=new Image();img.onload=()=>addImageElement(img.src,img.naturalWidth,img.naturalHeight);img.src=String(reader.result)}
          reader.readAsDataURL(file)
        }}/>
      </div>
      <SuitePager />
      <div className="zoom-control canvas-ui">
        <IconButton icon="minus" label={t('canvas.zoomOut')} size={15} onClick={() => zoomBy(1 / 1.2)} />
        <button className="zoom-value" onClick={() => { autoFit.current = false; zoomTo100() }}>
          {Math.round(viewport.scale * 100)}%
        </button>
        <IconButton icon="plus" label={t('canvas.zoomIn')} size={15} onClick={() => zoomBy(1.2)} />
        <IconButton
          icon="fit"
          label={t('canvas.fit')}
          size={15}
          onClick={() => {
            autoFit.current = true
            fitViewport()
          }}
        />
      </div>

      {selection.length > 0 && showToolbar && (
        <div className="selection-toolbar canvas-ui">
          <span className="toolbar-count">
            {t('canvas.selectionCount', { n: selection.length })}
          </span>
          <IconButton icon="duplicate" label={t('common.duplicate')} onClick={duplicateSelection} />
          <IconButton icon="forward" label={t('arrange.forward')} onClick={() => reorderSelection('forward')} />
          <IconButton icon="backward" label={t('arrange.backward')} onClick={() => reorderSelection('backward')} />
          <IconButton icon="sliders" label={t('mobile.properties')} onClick={() => openSheet('properties')} />
          <IconButton icon="trash" label={t('common.delete')} onClick={deleteSelection} danger />
        </div>
      )}

      <ReferencePanel />
    </div>
  )
}

function SuitePager() {
  const { suite, index } = useSuite()
  const change = usePageSwitch()
  const zh = useStore(s => s.locale === 'zh-CN')
  if (!suite.length) return null
  const go = (next: number) => change(suite[next])
  const prev = zh ? '上一页' : 'Previous page'
  const next = zh ? '下一页' : 'Next page'
  return (
    <nav className="suite-pager canvas-ui" aria-label={zh ? '设计翻页' : 'Design pages'}
      onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      <button disabled={index <= 0} title={prev} aria-label={prev} onClick={() => go(index - 1)}>‹</button>
      <select aria-label={zh ? '选择页面' : 'Select page'} value={index} onChange={e => go(Number(e.target.value))}>
        {index < 0 && <option disabled value={-1}>{zh ? '查看设计' : 'View pages'} · {suite.length}</option>}
        {suite.map((page, i) => <option key={page.id} value={i}>
          {i + 1} / {suite.length} · {page.intent?.blueprint?.screen || page.name}
        </option>)}
      </select>
      <button disabled={index === suite.length - 1} title={next} aria-label={next} onClick={() => go(index + 1)}>›</button>
    </nav>
  )
}
