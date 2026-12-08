import { ExportDialog } from './components/ExportDialog'
import { useEffect, useRef, useState } from 'react'
import { TopBar } from './components/TopBar'
import { LeftPanel } from './components/LeftPanel'
import { Canvas } from './components/Canvas'
import { PropertiesPanel } from './components/PropertiesPanel'
import { MobileNav, Sheets } from './components/Sheets'
import { Modals } from './components/Modals'
import { AiPanel } from './components/AiPanel'
import { ToastHost } from './components/ui'
import { closeAi } from './ai/controller'
import { useMediaQuery } from './hooks'
import { useT } from './i18n'
import {
  groupSelection, ungroupSelection,
  closeSheet,
  copySelection,
  deleteSelection,
  docSave,
  duplicateSelection,
  fitViewport,
  getState,
  librarySave,
  nudgeSelection,
  pasteClipboard,
  redo,
  selectAll,
  setMultiSelectMode,
  setSelection,
  showToastKey,
  undo,
  useStore,
  zoomTo100,
} from './store'

export default function App() {
  const { t, locale } = useT()
  const doc = useStore((s) => s.doc)
  const library = useStore((s) => s.library)
  const toasts = useStore((s) => s.ui.toasts)
  const aiOpen = useStore((s) => s.ai.open)
  const isMobile = useMediaQuery('(max-width: 899px)')
  const showRight = useMediaQuery('(min-width: 1200px)')
  const selection = useStore((s) => s.selection)
  const [propsOpen, setPropsOpen] = useState(showRight)
  useEffect(() => {
    if (selection.length) setPropsOpen(true)
  }, [selection])
  const warned = useRef(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!docSave() && !warned.current) {
        warned.current = true
        showToastKey('toast.autosaveOff')
      }
    }, 400)
    return () => window.clearTimeout(timer)
  }, [doc])

  useEffect(() => {
    const timer = window.setTimeout(() => librarySave(), 300)
    return () => window.clearTimeout(timer)
  }, [library])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  useEffect(() => {
    document.title = `${doc.name || t('app.untitled')} — ${t('app.name')}`
  }, [doc.name, locale, t])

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

    const onKey = (e: KeyboardEvent) => {
      const s = getState()
      if (s.ui.editingId) return
      if (isTyping(e.target)) return
      if (s.ui.modal) return
      if (e.key === 'Escape' && s.ai.open) {
        e.preventDefault()
        closeAi()
        return
      }
      if ((e.target as HTMLElement | null)?.closest?.('.ai-panel')) return
      if (s.ui.sheet) {
        if (e.key === 'Escape') {
          e.preventDefault()
          closeSheet()
        }
        return
      }

      const mod = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()

      if (mod && key === 'g') {
        e.preventDefault()
        if (e.shiftKey) ungroupSelection()
        else groupSelection()
        return
      }
      if (mod && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
        return
      }
      if (mod && key === 'y') {
        e.preventDefault()
        redo()
        return
      }
      if (mod && key === 'a') {
        e.preventDefault()
        selectAll()
        return
      }
      if (mod && key === 'c') {
        e.preventDefault()
        copySelection()
        return
      }
      if (mod && key === 'v') {
        e.preventDefault()
        pasteClipboard()
        return
      }
      if (mod && key === 'd') {
        e.preventDefault()
        duplicateSelection()
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        deleteSelection()
        return
      }
      if (e.key.startsWith('Arrow')) {
        if (!s.selection.length) return
        e.preventDefault()
        const step = e.shiftKey ? 10 : 1
        if (e.key === 'ArrowLeft') nudgeSelection(-step, 0)
        else if (e.key === 'ArrowRight') nudgeSelection(step, 0)
        else if (e.key === 'ArrowUp') nudgeSelection(0, -step)
        else if (e.key === 'ArrowDown') nudgeSelection(0, step)
        return
      }
      if (e.shiftKey && e.code === 'Digit1') {
        e.preventDefault()
        fitViewport()
        return
      }
      if (e.shiftKey && e.code === 'Digit0') {
        e.preventDefault()
        zoomTo100()
        return
      }
      if (e.key === 'Escape') {
        if (s.ui.multiSelectMode) {
          setMultiSelectMode(false)
          return
        }
        if (s.selection.length > 1) setSelection([s.selection[0]])
        else setSelection([])
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={`app ${isMobile ? 'is-mobile' : ''} ${aiOpen ? 'ai-open' : ''}`}>
      <TopBar compact={isMobile} propsOpen={propsOpen} toggleProps={() => setPropsOpen(v => !v)} />
      <div className="workspace">
        {!isMobile && <LeftPanel />}
        <Canvas showToolbar={!propsOpen || isMobile} />
        {!isMobile && propsOpen && <PropertiesPanel onClose={() => setPropsOpen(false)} />}
      </div>
      {isMobile && <MobileNav />}
      <Sheets />
      <AiPanel />
      <Modals />
      <ExportDialog />
      <ToastHost toasts={toasts} />
    </div>
  )
}
