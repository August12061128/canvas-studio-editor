import { usePageSwitch,useSuite } from '../lib/suite'
import { useRef } from 'react'
import { useT } from '../i18n'
import {
  addElement,
  addImageElement,
  setIdeasTab,
  setLeftTab,
  useStore,
} from '../store'
import type { PanelTab } from '../types'
import { Icon, type IconName } from './Icons'
import { LayersPanel } from './LayersPanel'
import { IdeaGallery } from './IdeaGallery'
import { MyBoardsView } from './MyBoardsView'
import { Segmented } from './ui'

const tabs: { key: PanelTab; icon: IconName }[] = [
  { key: 'layers', icon: 'layers' },
  { key: 'elements', icon: 'grid' },
  { key: 'ideas', icon: 'sparkle' },
]

const addButtons: { type: 'rect' | 'ellipse' | 'text' | 'image'; icon: IconName }[] = [
  { type: 'rect', icon: 'rect' },
  { type: 'ellipse', icon: 'ellipse' },
  { type: 'text', icon: 'text' },
  { type: 'image', icon: 'image' },
]

export function LeftPanel() {
  const { t,locale } = useT()
  const {suite,index}=useSuite()
  const change=usePageSwitch()
  const leftTab = useStore((s) => s.ui.leftTab)
  const ideasTab = useStore((s) => s.ui.ideasTab)
  const imageRef = useRef<HTMLInputElement>(null)

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') return
      const img = new Image()
      img.onload = () =>
        addImageElement(reader.result as string, img.naturalWidth, img.naturalHeight)
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  }

  const handleAdd = (type: 'rect' | 'ellipse' | 'text' | 'image') => {
    if (type === 'image') imageRef.current?.click()
    else addElement(type)
  }

  return (
    <aside className="left-panel">
      <div className="panel-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`panel-tab ${leftTab === tab.key ? 'active' : ''}`}
            onClick={() => setLeftTab(tab.key)}
          >
            <Icon name={tab.icon} size={16} />
            <span>
              {tab.key === 'layers' ? t('layers.title') : tab.key === 'elements' ? t('panel.elements') : t('panel.inspirations')}
            </span>
          </button>
        ))}
      </div>

      <div className="panel-scroll">
        {leftTab === 'layers' && <>
          {!!suite.length && <details className="studio-pages" open>
            <summary>{locale==='zh-CN'?'页面':'Pages'} · {suite.length}</summary>
            {suite.map((page,i)=><button key={page.id} aria-current={index===i} onClick={()=>change(page)}>
              <Icon name="rect" size={14}/><span>{String(i+1).padStart(2,'0')}</span>
              {page.intent?.blueprint?.screen||page.name}{index===i && <b>✓</b>}
            </button>)}
          </details>}
          <LayersPanel />
        </>}
        {leftTab === 'elements' && (
          <div className="elements-tab">
            <div className="gallery-head compact">
              <div>
                <h3>{t('element.add')}</h3>
              </div>
            </div>
            <div className="add-grid">
              {addButtons.map((btn) => (
                <button
                  key={btn.type}
                  className="add-card"
                  onClick={() => handleAdd(btn.type)}
                >
                  <span className="add-icon">
                    <Icon name={btn.icon} size={22} />
                  </span>
                  <span>
                    {btn.type === 'rect'
                      ? t('element.rect')
                      : btn.type === 'ellipse'
                        ? t('element.ellipse')
                        : btn.type === 'text'
                          ? t('element.text')
                          : t('element.image')}
                  </span>
                </button>
              ))}
            </div>
            <input
              ref={imageRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleImage}
            />

          </div>
        )}

        {leftTab === 'ideas' && (
          <div className="inspirations-tab">
            <div className="panel-segment">
              <Segmented
                options={[
                  { value: 'discover', label: t('insp.discover') },
                  { value: 'my', label: t('insp.my') },
                ]}
                value={ideasTab === 'my' ? 'my' : 'discover'}
                onChange={(v) => setIdeasTab(v as 'discover' | 'my')}
              />
            </div>
            {ideasTab === 'my' ? (
              <MyBoardsView mode="panel" />
            ) : (
              <IdeaGallery mode="panel" />
            )}
          </div>
        )}
      </div>
    </aside>
  )
}
