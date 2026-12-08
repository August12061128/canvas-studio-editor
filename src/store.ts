import { useSyncExternalStore } from 'react'
import type {
  AiState,
  AlignKind,
  Artboard,
  Doc,
  Element,
  LibraryState,
  Locale,
  ModalState,
  PanelTab,
  SheetKind,
  Snapshot,
  TemplateDef,
  UIState,
  Viewport,
} from './types'
import { t, detectLocale, type DictKey } from './i18n/dict'
import {
  centerOf,
  clamp,
  computeSnap,
  elementAABB,
  rectsIntersect,
  scaleElementsInBox,
  scaleElementFromHandle,
  selectionAABB,
  rotateElementsAround,
  type Point,
  type Rect,
  type SnapResult,
} from './lib/geometry'
import {
  cloneElements,
  createEllipseElement,
  createImageElement,
  createRectElement,
  createStarterDoc,
  createTextElement,
  fitTextElement,
  uid,
} from './lib/elements'

export const DOC_KEY = 'ui-editor:doc:v1'
export const SETTINGS_KEY = 'ui-editor:settings:v1'
export const LIBRARY_KEY = 'ui-editor:library:v1'
const MAX_HISTORY = 100

export interface AppState {
  doc: Doc
  selection: string[]
  viewport: Viewport
  past: Snapshot[]
  future: Snapshot[]
  locale: Locale
  library: LibraryState
  ui: UIState
  ai: AiState
  canvasSize: { w: number; h: number }
}

function loadDoc(): Doc {
  try {
    const raw = localStorage.getItem(DOC_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (
        parsed &&
        parsed.version === 1 &&
        parsed.artboard &&
        Array.isArray(parsed.elements)
      ) {
        return parsed as Doc
      }
    }
  } catch {
    /* ignore */
  }
  return createStarterDoc()
}

function loadLibrary(): LibraryState {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (
        parsed &&
        parsed.version === 1 &&
        Array.isArray(parsed.boards) &&
        Array.isArray(parsed.savedIds)
      ) {
        return {
          version: 1,
          boards: parsed.boards.filter(
            (b: any) => b && typeof b.id === 'string' && Array.isArray(b.itemIds),
          ),
          savedIds: parsed.savedIds.filter((x: any) => typeof x === 'string'),
        }
      }
    }
  } catch {
    /* ignore */
  }
  return { version: 1, boards: [], savedIds: [] }
}

function freshUI(): UIState {
  return {
    leftTab: 'layers',
    ideasTab: 'discover',
    activeBoardId: null,
    sheet: null,
    modal: null,
    toasts: [],
    editingId: null,
    referenceId: null,
    referenceOpacity: 0.45,
    referenceScale: 1,
    showHelpHint: true,
    multiSelectMode: false,
  }
}

function createInitialState(): AppState {
  return {
    doc: loadDoc(),
    selection: [],
    viewport: { scale: 1, tx: 0, ty: 0 },
    past: [],
    future: [],
    locale: detectLocale(),
    library: loadLibrary(),
    ui: freshUI(),
    ai: {
      open: false,
      messages: [],
      input: '',
      attachments: [],
      generating: false,
      processing: false,
      runId: 0,
      apiConfigured: null,
      apiError: false,
      apiProvider: 'claude',
      model: 'claude-opus-5-5',
    },
    canvasSize: { w: 0, h: 0 },
  }
}

let state: AppState = createInitialState()
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getState() {
  return state
}

export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  )
}

function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch
  state = { ...state, ...p }
  emit()
}

export function patchUI(patch: Partial<UIState>) {
  setState((s) => ({ ui: { ...s.ui, ...patch } }))
}

export function patchAi(patch: Partial<AiState>) {
  setState((s) => ({ ai: { ...s.ai, ...patch } }))
}

export function setLocale(locale: Locale) {
  setState({ locale })
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ version: 1, locale }))
  } catch {
    /* ignore */
  }
  document.documentElement.lang = locale
}

export function setLeftTab(tab: PanelTab) {
  patchUI({ leftTab: tab })
}

export function setIdeasTab(tab: UIState['ideasTab']) {
  patchUI({ ideasTab: tab })
}

export function setActiveBoardId(id: string | null) {
  patchUI({ activeBoardId: id })
}

export function openSheet(sheet: SheetKind) {
  patchUI({ sheet })
}

export function closeSheet() {
  patchUI({ sheet: null })
}

export function setModal(modal: ModalState) {
  patchUI({ modal })
}

export function closeModal() {
  patchUI({ modal: null })
}

export function setCanvasSize(w: number, h: number) {
  if (state.canvasSize.w === w && state.canvasSize.h === h) return
  setState({ canvasSize: { w, h } })
}

export function setViewportTransform(scale: number, tx: number, ty: number) {
  setState({ viewport: { scale, tx, ty } })
}

export function fitViewport() {
  const { w, h } = state.canvasSize
  if (!w || !h) return
  const { artboard } = state.doc
  const pad = w < 900 ? 24 : 72
  const scale = clamp(
    Math.min((w - pad * 2) / artboard.w, (h - (window.innerWidth >= 900 ? 144 : pad * 2)) / artboard.h),
    0.1,
    8,
  )
  setState({
    viewport: {
      scale,
      tx: (w - artboard.w * scale) / 2,
      ty: (h - artboard.h * scale) / 2,
    },
  })
}

export function zoomTo100() {
  const { w, h } = state.canvasSize
  const { artboard } = state.doc
  setState({
    viewport: {
      scale: 1,
      tx: (w - artboard.w) / 2,
      ty: (h - artboard.h) / 2,
    },
  })
}

// Paths run from the outer group to the immediate parent. Geometry stays in artboard coordinates.
export function layerUnits(elements: Element[], depth=0) {
  const groups = new Map<string,Element[]>()
  for (const el of elements) {
    const id = el.groupPath?.[depth]
    const key = id ? 'g:'+id : 'e:'+el.id
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(el)
  }
  return [...groups.values()]
}

function expanded(ids:string[]) {
  const wanted = new Set(ids)
  return layerUnits(state.doc.elements).filter(unit=>unit.some(e=>wanted.has(e.id) && !e.hidden && !e.locked))
    .flat().filter(e=>!e.locked && !e.hidden).map(e=>e.id)
}

export function setSelection(ids:string[]) {
  setState({selection:expanded(ids)})
}

export function selectChild(id:string, group?:string) {
  const el=state.doc.elements.find(e=>e.id===id)
  if(el && !el.locked && !el.hidden) setState({selection:group ? state.doc.elements.filter(e=>e.groupPath?.includes(group)&&!e.locked&&!e.hidden).map(e=>e.id) : [id]})
}

export function toggleSelection(id:string) {
  const unit=expanded([id])
  if (!unit.length) return
  const rest=state.selection.filter(x=>!unit.includes(x))
  setSelection(state.selection.includes(id)?rest:[...rest,...unit])
}

export function renameLayer(id:string, value:string, group=false) {
  const name=value.trim().slice(0,64)
  if(!name) return
  const next=state.doc.elements.map(e=>{
    if(group && e.groupPath?.includes(id) && e.groupNames?.[id]!==name)
      return {...e,groupNames:{...e.groupNames,[id]:name}}
    if(!group && e.id===id && e.layerName!==name) return {...e,layerName:name}
    return e
  })
  if(next.some((e,i)=>e!==state.doc.elements[i])) commitElements(next)
}

export function groupSelection() {
  const ids=new Set(expanded(state.selection))
  const units=layerUnits(state.doc.elements).filter(u=>u.some(e=>ids.has(e.id)))
  if(units.length<2 || units.some(u=>u.some(e=>e.hidden||e.locked))) return
  const group=uid()
  const used=new Set(state.doc.elements.flatMap(e=>Object.values(e.groupNames??{})))
  const prefix=state.locale==='zh-CN'?'组合 ':'Group '
  let n=1
  while(used.has(prefix+n)) n++
  const members=units.flat().map(e=>({...e,groupNames:{...e.groupNames,[group]:prefix+n},groupPath:[group,...(e.groupPath??[])]}))
  const top=state.doc.elements.indexOf(units.at(-1)!.at(-1)!)
  const next=state.doc.elements.flatMap((e,i)=>i===top?members:ids.has(e.id)?[]:[e])
  commitElements(next,members.map(e=>e.id))
}

export function ungroupSelection(groupId?:string) {
  const groups=new Set(groupId?[groupId]:selectedElements().map(e=>e.groupPath?.[0]).filter(Boolean))
  const members=state.doc.elements.filter(e=>e.groupPath?.some(id=>groups.has(id)))
  if(!members.length || members.some(e=>e.locked)) return
  commitElements(state.doc.elements.map(e=>members.includes(e)
    ? {...e,groupPath:e.groupPath!.filter(id=>!groups.has(id))}:e),
    members.filter(e=>!e.hidden).map(e=>e.id))
}

export function toggleGroupLock(id:string) {
  const members=state.doc.elements.filter(e=>e.groupPath?.includes(id))
  const release=members.some(e=>e.groupLocks?.includes(id))
  commitElements(state.doc.elements.map(e=>{
    if(!members.includes(e)) return e
    const previous=e.groupLocks??[]
    const selfLocked=previous.length?!!e.selfLocked:!!e.locked
    const groupLocks=release?previous.filter(key=>key!==id):[...previous,id]
    return {...e,groupLocks,selfLocked,locked:selfLocked||groupLocks.length>0}
  }),[])
}

export function selectAll() {
  setSelection(state.doc.elements.filter((e) => !e.hidden).map((e) => e.id))
}

export function clearSelection() {
  setSelection([])
}

export function startEditing(id: string) {
  if (state.doc.elements.some(e=>e.id===id && !e.locked && !e.hidden)) patchUI({ editingId: id })
}

export function stopEditing() {
  patchUI({ editingId: null })
}

function snapshot(): Snapshot {
  return {
    elements: state.doc.elements,
    selection: state.selection,
    artboard: state.doc.artboard,
  }
}

export function captureSnapshot(): Snapshot {
  return snapshot()
}

export function recordHistory(before: Snapshot) {
  setState((s) => ({
    past: [...s.past.slice(-(MAX_HISTORY - 1)), before],
    future: [],
  }))
}

export function commitElements(elements: Element[], selection?: string[]) {
  const s = state
  const before = snapshot()
  elements=elements.map(e=>e.groupNames && Object.keys(e.groupNames).some(k=>!e.groupPath?.includes(k))
    ? {...e,groupNames:Object.fromEntries(Object.entries(e.groupNames).filter(([k])=>e.groupPath?.includes(k)))} : e)
  const nextSelection = (selection ?? s.selection).filter((id) =>
    elements.some((e) => e.id === id && !e.locked && !e.hidden),
  )
  setState({
    past: [...s.past.slice(-(MAX_HISTORY - 1)), before],
    future: [],
    doc: { ...s.doc, elements },
    selection: nextSelection,
    ui: { ...s.ui, editingId: null },
  })
}

export function setElementsTransient(elements: Element[]) {
  setState((s) => ({ doc: { ...s.doc, elements } }))
}

export function undo() {
  const s = state
  if (!s.past.length) return
  const prev = s.past[s.past.length - 1]
  const current = snapshot()
  setState({
    past: s.past.slice(0, -1),
    future: [current, ...s.future].slice(0, MAX_HISTORY),
    doc: { ...s.doc, elements: prev.elements, artboard: prev.artboard },
    selection: prev.selection.filter((id) => prev.elements.some((e) => e.id === id)),
    ui: { ...s.ui, editingId: null },
  })
}

export function redo() {
  const s = state
  if (!s.future.length) return
  const next = s.future[0]
  const current = snapshot()
  setState({
    past: [...s.past.slice(-(MAX_HISTORY - 1)), current],
    future: s.future.slice(1),
    doc: { ...s.doc, elements: next.elements, artboard: next.artboard },
    selection: next.selection.filter((id) => next.elements.some((e) => e.id === id)),
    ui: { ...s.ui, editingId: null },
  })
}

export function selectedElements(): Element[] {
  const ids = new Set(state.selection)
  return state.doc.elements.filter((e) => ids.has(e.id) && !e.locked && !e.hidden)
}

export function updateElement(id: string, patch: Partial<Element>) {
  const elements = state.doc.elements.map((e) =>
    !e.locked && e.id === id ? ({ ...e, ...patch } as Element) : e,
  )
  commitElements(elements)
}

export function updateElements(ids: string[], patch: Partial<Element>) {
  const set = new Set(ids)
  const elements = state.doc.elements.map((e) =>
    !e.locked && set.has(e.id) ? ({ ...e, ...patch } as Element) : e,
  )
  commitElements(elements)
}

export function updateElementSilent(id: string, patch: Partial<Element>) {
  const elements = state.doc.elements.map((e) =>
    !e.locked && e.id === id ? ({ ...e, ...patch } as Element) : e,
  )
  setState((s) => ({ doc: { ...s.doc, elements } }))
}

export function updateElementsSilent(ids: string[], patch: Partial<Element>) {
  const set = new Set(ids)
  const elements = state.doc.elements.map((e) =>
    !e.locked && set.has(e.id) ? ({ ...e, ...patch } as Element) : e,
  )
  setState((s) => ({ doc: { ...s.doc, elements } }))
}

export function toggleLock(id: string) {
  const el = state.doc.elements.find((e) => e.id === id)
  if (!el) return
  commitElements(state.doc.elements.map(e=>e.id===id?{...e,locked:!e.locked}:e),[])
}

export function toggleHidden(id: string) {
  const el = state.doc.elements.find((e) => e.id === id)
  if (!el || el.locked) return
  const nextHidden = !el.hidden
  const elements = state.doc.elements.map((e) =>
    e.id === id ? { ...e, hidden: nextHidden } : e,
  )
  commitElements(elements, nextHidden ? state.selection.filter((s) => s !== id) : undefined)
}

export function deleteSelection() {
  if (!state.selection.length) return
  const ids = new Set(selectedElements().map(e=>e.id))
  const remaining=state.doc.elements.filter(e=>!ids.has(e.id))
  const parents=new Map<string,Set<string>>()
  for(const e of remaining) e.groupPath?.forEach((key,i)=>{
    if(!parents.has(key)) parents.set(key,new Set())
    parents.get(key)!.add(e.groupPath?.[i+1]??e.id)
  })
  commitElements(
    remaining.map(e=>e.groupPath ? {...e,groupPath:e.groupPath.filter(key=>parents.get(key)!.size>1)}:e),
    [],
  )
  showToastKey('toast.deleted')
}

let clipboard: Element[] = []

export function copySelection() {
  const els = selectedElements()
  if (!els.length) return
  clipboard = els.map((e) => ({ ...e }))
  showToastKey('toast.copied')
}

export function pasteClipboard() {
  if (!clipboard.length) {
    showToastKey('toast.nothingToPaste')
    return
  }
  const clones = cloneElements(clipboard, 16)
  commitElements([...state.doc.elements, ...clones], clones.map((e) => e.id))
  showToastKey('toast.pasted')
}

export function duplicateSelection() {
  const els = selectedElements()
  if (!els.length) return
  const clones = cloneElements(els, 16)
  commitElements([...state.doc.elements, ...clones], clones.map((e) => e.id))
  showToastKey('toast.duplicated')
}

export function nudgeSelection(dx: number, dy: number) {
  if (!state.selection.length) return
  const ids = new Set(selectedElements().map(e=>e.id))
  const elements = state.doc.elements.map((e) =>
    ids.has(e.id) ? { ...e, x: e.x + dx, y: e.y + dy } : e,
  )
  commitElements(elements)
}

export function reorderSelection(kind: 'forward' | 'backward' | 'front' | 'back') {
  const units=layerUnits(state.doc.elements)
  const picked=(u:Element[])=>u.every(e=>!e.locked && state.selection.includes(e.id))
  if(!units.some(picked)) return
  if(kind==='front'||kind==='back') {
    const sign=kind==='front'?1:-1
    units.sort((a,b)=>sign*(Number(picked(a))-Number(picked(b))))
  } else {
    const step=kind==='forward'?1:-1
    for(let i=step===1?units.length-2:1;i>=0 && i<units.length && units[i+step];i-=step) {
      if(picked(units[i])&&!picked(units[i+step])) {
        const tmp=units[i];units[i]=units[i+step];units[i+step]=tmp
      }
    }
  }
  commitElements(units.flat())
}

export function alignSelected(kind: AlignKind) {
  const sel = selectedElements()
  if (!sel.length) return
  const { artboard } = state.doc
  const target: Rect =
    layerUnits(sel).length === 1
      ? { x: 0, y: 0, w: artboard.w, h: artboard.h }
      : selectionAABB(sel) ?? { x: 0, y: 0, w: artboard.w, h: artboard.h }
  const boxes=new Map<string,Rect>()
  const units=layerUnits(sel)
  for(const unit of units) {
    const box=selectionAABB(unit)!
    for(const e of unit) boxes.set(e.id,box)
  }
  const elements = state.doc.elements.map((e) => {
    const a=boxes.get(e.id)
    if (!a) return e
    let dx = 0
    let dy = 0
    switch (kind) {
      case 'left':
        dx = target.x - a.x
        break
      case 'centerH':
        dx = target.x + target.w / 2 - (a.x + a.w / 2)
        break
      case 'right':
        dx = target.x + target.w - (a.x + a.w)
        break
      case 'top':
        dy = target.y - a.y
        break
      case 'centerV':
        dy = target.y + target.h / 2 - (a.y + a.h / 2)
        break
      case 'bottom':
        dy = target.y + target.h - (a.y + a.h)
        break
    }
    return { ...e, x: e.x + dx, y: e.y + dy }
  })
  commitElements(elements)
}

export function distributeSelected(axis: 'h' | 'v') {
  const sel = selectedElements()
  if (layerUnits(sel).length < 3) {
    showToastKey('align.needsThree')
    return
  }
  const items = layerUnits(sel)
    .map(unit => ({ unit, box: selectionAABB(unit)! }))
    .sort((a, b) => (axis === 'h' ? a.box.x - b.box.x : a.box.y - b.box.y))
  const first = items[0].box
  const last = items[items.length - 1].box
  const span =
    axis === 'h' ? last.x + last.w - first.x : last.y + last.h - first.y
  const total = items.reduce((sum, it) => sum + (axis === 'h' ? it.box.w : it.box.h), 0)
  const gap = (span - total) / (items.length - 1)
  let cursor = axis === 'h' ? first.x : first.y
  const delta = new Map<string, number>()
  for (const it of items) {
    for(const el of it.unit) delta.set(el.id, cursor - (axis === 'h' ? it.box.x : it.box.y))
    cursor += (axis === 'h' ? it.box.w : it.box.h) + gap
  }
  const elements = state.doc.elements.map((e) => {
    const d = delta.get(e.id)
    if (!d) return e
    return axis === 'h' ? { ...e, x: e.x + d } : { ...e, y: e.y + d }
  })
  commitElements(elements)
}

function viewCenter(): Point {
  const { w, h } = state.canvasSize
  const { scale, tx, ty } = state.viewport
  if (!w || !h) {
    return { x: state.doc.artboard.w / 2, y: state.doc.artboard.h / 2 }
  }
  return { x: (w / 2 - tx) / scale, y: (h / 2 - ty) / scale }
}

export function addElement(type: 'rect' | 'ellipse' | 'text') {
  const c = viewCenter()
  const offset = (state.doc.elements.length % 4) * 12
  let el: Element
  if (type === 'rect') {
    el = createRectElement(0, 0, 240, 160)
  } else if (type === 'ellipse') {
    el = createEllipseElement(0, 0, 180, 180)
  } else {
    el = createTextElement(0, 0, t(state.locale, 'element.textPlaceholder'), {
      fontSize: 28,
      fontWeight: 600,
    })
  }
  el.x = Math.round(c.x - el.w / 2 + offset)
  el.y = Math.round(c.y - el.h / 2 + offset)
  commitElements([...state.doc.elements, el], [el.id])
  patchUI({ sheet: null, leftTab: 'elements' })
}

export function addImageElement(src: string, naturalW: number, naturalH: number) {
  const c = viewCenter()
  const el = createImageElement(src, naturalW, naturalH, c.x, c.y)
  commitElements([...state.doc.elements, el], [el.id])
}

export function applyTemplate(tpl: TemplateDef, mode: 'append' | 'replace') {
  const clones = cloneElements(tpl.elements)
  const elements =
    mode === 'replace' ? clones : [...state.doc.elements, ...clones]
  commitElements(elements, clones.map((e) => e.id))
  patchUI({ modal: null, sheet: null, leftTab: 'elements' })
  showToastKey('toast.templateLoaded')
  requestAnimationFrame(() => fitViewport())
}

export function clearCanvas() {
  commitElements([], [])
  patchUI({ modal: null })
}

function scaleElementsToBoard(elements: Element[], from: Artboard, to: Artboard): Element[] {
  if (!from.w || !from.h) return elements
  const pad = 0.06
  const scale = Math.min(
    (to.w * (1 - pad * 2)) / from.w,
    (to.h * (1 - pad * 2)) / from.h,
  )
  const dx = (to.w - from.w * scale) / 2
  const dy = (to.h - from.h * scale) / 2
  return elements.map((el) => {
    const next = {
      ...el,
      x: el.x * scale + dx,
      y: el.y * scale + dy,
      w: el.w * scale,
      h: el.h * scale,
    } as Element
    if (next.type === 'text') {
      next.fontSize = Math.max(6, next.fontSize * scale)
    }
    if (next.type === 'rect' || next.type === 'ellipse') {
      next.strokeWidth = next.strokeWidth * scale
    }
    if (next.type === 'rect' || next.type === 'image') {
      next.radius = next.radius * scale
    }
    return next
  })
}

export function applyGeneratedDesign(
  sourceElements: Element[],
  designArtboard: Artboard,
  mode: 'replace' | 'append',
) {
  if (!sourceElements.length) return
  const before = snapshot()
  const clones = cloneElements(sourceElements)
  let elements: Element[]
  let artboard: Artboard
  if (mode === 'replace') {
    elements = clones
    artboard = {
      w: Math.max(320, Math.min(4000, Math.round(designArtboard.w))),
      h: Math.max(320, Math.min(4000, Math.round(designArtboard.h))),
    }
  } else {
    elements = [...state.doc.elements, ...scaleElementsToBoard(clones, designArtboard, state.doc.artboard)]
    artboard = state.doc.artboard
  }
  setState((s) => ({
    past: [...s.past.slice(-(MAX_HISTORY - 1)), before],
    future: [],
    doc: { ...s.doc, elements, artboard },
    selection: [],
    ui: { ...s.ui, editingId: null, modal: null, sheet: null },
  }))
  if (mode === 'replace') requestAnimationFrame(() => fitViewport())
}

export function setDocName(name: string) {
  setState((s) => ({ doc: { ...s.doc, name } }))
}

export function replaceDoc(next: Doc) {
  const s = state
  setState({
    past: [...s.past.slice(-(MAX_HISTORY - 1)), snapshot()],
    future: [],
    doc: next,
    selection: [],
    ui: { ...s.ui, modal: null, editingId: null },
  })
}

export function isValidDoc(value: unknown): value is Doc {
  if (!value || typeof value !== 'object') return false
  const d = value as any
  return (
    d.version === 1 &&
    d.artboard &&
    typeof d.artboard.w === 'number' &&
    typeof d.artboard.h === 'number' &&
    Array.isArray(d.elements) && d.elements.every((e:Element)=>e && (e.layerName==null || typeof e.layerName==="string") && (e.groupNames==null || Object.values(e.groupNames).every(n=>typeof n==="string")) && (e.groupLocks==null || (Array.isArray(e.groupLocks) && e.groupLocks.every((id:string)=>Array.isArray(e.groupPath)&&e.groupPath.includes(id)))) && (e.groupPath==null || (Array.isArray(e.groupPath) && e.groupPath.length<=100 && e.groupPath.every(id=>typeof id==="string" && !!id))))
  )
}

export function startReference(id: string) {
  patchUI({ referenceId: id, referenceOpacity: 0.45, referenceScale: 1, modal: null })
}

export function closeReference() {
  patchUI({ referenceId: null })
}

export function setReferenceOpacity(v: number) {
  patchUI({ referenceOpacity: clamp(v, 0.05, 1) })
}

export function setReferenceScale(v: number) {
  patchUI({ referenceScale: clamp(v, 0.2, 2) })
}

export function showToast(message: string) {
  const id = uid()
  setState((s) => ({
    ui: { ...s.ui, toasts: [...s.ui.toasts, { id, message }] },
  }))
  window.setTimeout(() => {
    setState((s) => ({
      ui: { ...s.ui, toasts: s.ui.toasts.filter((x) => x.id !== id) },
    }))
  }, 2600)
}

export function showToastKey(key: DictKey, vars?: Record<string, string | number>) {
  showToast(t(state.locale, key, vars))
}

export function dismissHint() {
  patchUI({ showHelpHint: false })
}

export function setMultiSelectMode(on: boolean) {
  patchUI({ multiSelectMode: on })
}

// —— Library ——

export function isSaved(id: string) {
  return state.library.savedIds.includes(id)
}

export function saveInspiration(id: string, boardId?: string) {
  const s = state
  let boards = s.library.boards
  let boardName = ''
  if (boardId) {
    boards = boards.map((b) => {
      if (b.id !== boardId) return b
      boardName = b.name
      return { ...b, itemIds: Array.from(new Set([...b.itemIds, id])) }
    })
  }
  setState({
    library: {
      ...s.library,
      boards,
      savedIds: Array.from(new Set([...s.library.savedIds, id])),
    },
  })
  if (boardId && boardName) {
    showToastKey('insp.savedToBoard', { name: boardName })
  } else {
    showToastKey('insp.savedToast')
  }
}

export function unsaveInspiration(id: string) {
  const s = state
  setState({
    library: {
      ...s.library,
      savedIds: s.library.savedIds.filter((x) => x !== id),
      boards: s.library.boards.map((b) => ({
        ...b,
        itemIds: b.itemIds.filter((x) => x !== id),
      })),
    },
  })
  showToastKey('insp.unsavedToast')
}

export function toggleSaveInspiration(id: string) {
  if (isSaved(id)) unsaveInspiration(id)
  else saveInspiration(id)
}

export function createBoard(name: string): string {
  const id = uid()
  const board = {
    id,
    name: name.trim() || `${t(state.locale, 'insp.newBoard')} ${state.library.boards.length + 1}`,
    createdAt: Date.now(),
    itemIds: [],
  }
  setState((s) => ({
    library: { ...s.library, boards: [...s.library.boards, board] },
  }))
  showToastKey('insp.boardCreated')
  return id
}

export function renameBoard(id: string, name: string) {
  if (!name.trim()) return
  setState((s) => ({
    library: {
      ...s.library,
      boards: s.library.boards.map((b) => (b.id === id ? { ...b, name: name.trim() } : b)),
    },
  }))
}

export function deleteBoard(id: string) {
  setState((s) => ({
    library: { ...s.library, boards: s.library.boards.filter((b) => b.id !== id) },
    ui: {
      ...s.ui,
      modal: null,
      activeBoardId: s.ui.activeBoardId === id ? null : s.ui.activeBoardId,
    },
  }))
  showToastKey('insp.boardDeleted')
}

export function removeFromBoard(boardId: string, inspirationId: string) {
  setState((s) => ({
    library: {
      ...s.library,
      boards: s.library.boards.map((b) =>
        b.id === boardId
          ? { ...b, itemIds: b.itemIds.filter((x) => x !== inspirationId) }
          : b,
      ),
    },
  }))
}

export function librarySave() {
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(state.library))
  } catch {
    /* ignore */
  }
}

export function docSave() {
  try {
    localStorage.setItem(DOC_KEY, JSON.stringify(state.doc))
    return true
  } catch {
    return false
  }
}

// —— Transform helpers used by canvas gestures ——

export function snapMove(
  starts: Element[],
  delta: Point,
  othersRects: Rect[],
  artboard: Artboard,
  threshold: number,
): { elements: Element[]; snap: SnapResult } {
  const moved = starts.map((el) => ({ ...el, x: el.x + delta.x, y: el.y + delta.y }))
  const box = selectionAABB(moved)
  if (!box) return { elements: moved, snap: { dx: 0, dy: 0, guidesX: [], guidesY: [] } }
  const snap = computeSnap(box, othersRects, artboard, threshold)
  return {
    elements: moved.map((el) => ({ ...el, x: el.x + snap.dx, y: el.y + snap.dy })),
    snap,
  }
}

export function otherElementsRects(movingIds: Set<string>): Rect[] {
  return state.doc.elements
    .filter((e) => !movingIds.has(e.id) && !e.hidden)
    .map((e) => elementAABB(e))
}

export function marqueeSelection(rect: Rect, additive: boolean) {
  const ids = state.doc.elements
    .filter((e) => !e.hidden && rectsIntersect(elementAABB(e), rect))
    .map((e) => e.id)
  const merged = additive ? Array.from(new Set([...state.selection, ...ids])) : ids
  setSelection(merged)
}

export { centerOf, scaleElementFromHandle, scaleElementsInBox, rotateElementsAround }
