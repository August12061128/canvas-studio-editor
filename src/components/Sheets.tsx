import { useRef } from 'react'
import { useT } from '../i18n'
import type { DictKey } from '../i18n/dict'
import {
  addElement,
  addImageElement,
  closeSheet,
  deleteSelection,
  isValidDoc,
  openSheet,
  replaceDoc,
  reorderSelection,
  setIdeasTab,
  setLocale,
  setModal,
  showToastKey,
  useStore,
} from '../store'
import { openExport } from './ExportDialog'
import { useSuite } from '../lib/suite'
import type { SheetKind } from '../types'
import { Icon, type IconName } from './Icons'
import { IconButton, Segmented } from './ui'
import { AlignPanel } from './AlignPanel'
import { LayersPanel } from './LayersPanel'
import { PropertiesPanel } from './PropertiesPanel'
import { IdeaGallery } from './IdeaGallery'
import { MyBoardsView } from './MyBoardsView'
import { openAi } from '../ai/controller'

const sheetTitle: Record<Exclude<SheetKind, 'ideas'>, DictKey> = {
  add: 'element.add',
  layers: 'layers.title',
  align: 'align.title',
  more: 'common.more',
  properties: 'props.title',
}

function AddSheet() {
  const { t } = useT()
  const imageRef = useRef<HTMLInputElement>(null)

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') return
      const img = new Image()
      img.onload = () => {
        addImageElement(reader.result as string, img.naturalWidth, img.naturalHeight)
        closeSheet()
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  }

  const items: { type: 'rect' | 'ellipse' | 'text' | 'image'; icon: IconName; label: string }[] = [
    { type: 'rect', icon: 'rect', label: t('element.rect') },
    { type: 'ellipse', icon: 'ellipse', label: t('element.ellipse') },
    { type: 'text', icon: 'text', label: t('element.text') },
    { type: 'image', icon: 'image', label: t('element.image') },
  ]

  return (
    <div className="add-sheet">
      <div className="add-grid large">
        {items.map((item) => (
          <button
            key={item.type}
            className="add-card"
            onClick={() => {
              if (item.type === 'image') imageRef.current?.click()
              else {
                addElement(item.type)
                closeSheet()
              }
            }}
          >
            <span className="add-icon">
              <Icon name={item.icon} size={24} />
            </span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <button
        className="sheet-row"
        onClick={() => {
          closeSheet()
          openSheet('ideas')
        }}
      >
        <Icon name="sparkle" size={18} />
        <span>{t('insp.title')}</span>
        <Icon name="chevronRight" size={16} />
      </button>
      <input ref={imageRef} type="file" accept="image/*" hidden onChange={handleImage} />
    </div>
  )
}

function AlignSheet() {
  const { t } = useT()
  const count = useStore((s) => s.selection.length)
  return (
    <div className="align-sheet">
      <AlignPanel className="large" />
      <div className="sheet-row no-border">
        <span>{t('props.arrange')}</span>
        <div className="icon-row">
          <IconButton icon="backward" label={t('arrange.backward')} disabled={!count} onClick={() => reorderSelection('backward')} />
          <IconButton icon="forward" label={t('arrange.forward')} disabled={!count} onClick={() => reorderSelection('forward')} />
          <IconButton icon="front" label={t('arrange.front')} disabled={!count} onClick={() => reorderSelection('front')} />
          <IconButton icon="back" label={t('arrange.back')} disabled={!count} onClick={() => reorderSelection('back')} />
        </div>
      </div>
      <button className="danger-btn" disabled={!count} onClick={deleteSelection}>
        <Icon name="trash" size={16} />
        {t('common.delete')}
      </button>
    </div>
  )
}

function MoreSheet() {
  const { t, locale } = useT()
  const fileRef = useRef<HTMLInputElement>(null)

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      if (!isValidDoc(parsed)) throw new Error('invalid')
      replaceDoc({ ...parsed, name: parsed.name || '' })
      showToastKey('toast.imported')
      closeSheet()
    } catch {
      showToastKey('toast.importFailed')
    }
  }

  const { suite } = useSuite()

  return (
    <div className="more-sheet">
      <button className="sheet-row" onClick={() => openExport('png')}>
        <Icon name="download" size={18} />
        <span>{t('topbar.exportPng')}</span>
      </button>
      {!!suite.length && <button className="sheet-row" onClick={() => openExport('zip')}>
        <Icon name="download" size={18} /><span>{t('topbar.exportSuite')} · {suite.length}</span>
      </button>}
      <button className="sheet-row" onClick={() => openExport('svg')}>
        <Icon name="download" size={18} />
        <span>{t('topbar.exportSvg')}</span>
      </button>
      {!!suite.length && <button className="sheet-row" onClick={() => openExport('svgzip')}>
        <Icon name="download" size={18} /><span>{t('topbar.exportSvgSuite')} · {suite.length}</span>
      </button>}
      <button className="sheet-row" onClick={() => openExport('json')}>
        <Icon name="download" size={18} />
        <span>{t('topbar.exportJson')}</span>
      </button>
      <button className="sheet-row" onClick={() => fileRef.current?.click()}>
        <Icon name="upload" size={18} />
        <span>{t('topbar.importJson')}</span>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={handleImport}
      />

      <div className="sheet-row no-border">
        <Icon name="globe" size={18} />
        <span>{t('lang.title')}</span>
        <Segmented
          className="mini"
          options={[
            { value: 'zh-CN', label: t('lang.zh') },
            { value: 'en-US', label: t('lang.en') },
          ]}
          value={locale}
          onChange={(v) => {
            if (v !== locale) {
              setLocale(v as typeof locale)
              showToastKey('toast.languageSwitched')
            }
          }}
        />
      </div>

      <button
        className="sheet-row"
        onClick={() => {
          closeSheet()
          setModal({ type: 'help' })
        }}
      >
        <Icon name="help" size={18} />
        <span>{t('help.title')}</span>
      </button>
      <button
        className="sheet-row danger"
        onClick={() => {
          closeSheet()
          setModal({ type: 'clear' })
        }}
      >
        <Icon name="trash" size={18} />
        <span>{t('topbar.clear')}</span>
      </button>
    </div>
  )
}

function IdeasScreen() {
  const { t } = useT()
  const tab = useStore((s) => s.ui.ideasTab)
  return (
    <div className="ideas-screen">
      <header className="ideas-head">
        <h2>{t('insp.title')}</h2>
        <IconButton icon="close" label={t('common.close')} onClick={closeSheet} />
      </header>
      <div className="ideas-tabs">
        <Segmented
          options={[
            { value: 'discover', label: t('insp.discover') },
            { value: 'my', label: t('insp.my') },
          ]}
          value={tab}
          onChange={(v) => setIdeasTab(v as typeof tab)}
        />
      </div>
      <div className="ideas-body">
        {tab === 'my' ? <MyBoardsView mode="full" /> : <IdeaGallery mode="full" />}
      </div>
    </div>
  )
}

export function Sheets() {
  const { t } = useT()
  const sheet = useStore((s) => s.ui.sheet)
  if (!sheet) return null
  if (sheet === 'ideas') return <IdeasScreen />

  return (
    <div className="sheet-layer">
      <div className="sheet-backdrop" onPointerDown={closeSheet} />
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="sheet-grabber" />
        <div className="sheet-head">
          <h2>{t(sheetTitle[sheet])}</h2>
          <IconButton icon="close" label={t('common.close')} onClick={closeSheet} />
        </div>
        <div className="sheet-body">
          {sheet === 'add' && <AddSheet />}
          {sheet === 'layers' && <LayersPanel sheet />}
          {sheet === 'align' && <AlignSheet />}
          {sheet === 'properties' && <PropertiesPanel sheet />}
          {sheet === 'more' && <MoreSheet />}
        </div>
      </div>
    </div>
  )
}

export function MobileNav() {
  const { t } = useT()
  const sheet = useStore((s) => s.ui.sheet)
  const aiOpen = useStore((s) => s.ai.open)
  const items: { key: SheetKind; icon: IconName; label: string }[] = [
    { key: 'add', icon: 'plus', label: t('mobile.add') },
    { key: 'layers', icon: 'layers', label: t('mobile.layers') },
    { key: 'align', icon: 'align', label: t('mobile.align') },
    { key: 'ideas', icon: 'sparkle', label: t('mobile.ideas') },
    { key: 'more', icon: 'more', label: t('mobile.more') },
  ]
  const renderItem = (item: (typeof items)[number]) => (
    <button
      key={item.key}
      className={`nav-item ${sheet === item.key ? 'active' : ''}`}
      onClick={() => openSheet(item.key)}
    >
      <Icon name={item.icon} size={22} />
      <span>{item.label}</span>
    </button>
  )
  return (
    <nav className="mobile-nav">
      {items.slice(0, 4).map(renderItem)}
      <button
        className={`nav-item ai-nav ${aiOpen ? 'active' : ''}`}
        onClick={openAi}
        aria-label={t('ai.title')}
      >
        <Icon name="wand" size={22} />
        <span>{t('ai.nav')}</span>
      </button>
      {items.slice(4).map(renderItem)}
    </nav>
  )
}
