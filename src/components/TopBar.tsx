import { useRef } from 'react'
import { useT } from '../i18n'
import {
  replaceDoc,
  redo,
  setDocName,
  setLocale,
  setModal,
  showToastKey,
  undo,
  useStore,
  isValidDoc,
  openSheet,
} from '../store'
import { openExport } from './ExportDialog'
import { useSuite } from '../lib/suite'
import { toggleAi } from '../ai/controller'
import { Dropdown, IconButton, MenuItem } from './ui'
import { Icon } from './Icons'

export function TopBar({ compact, propsOpen, toggleProps }: { compact: boolean, propsOpen: boolean, toggleProps: () => void }) {
  const { t, locale } = useT()
  const doc = useStore((s) => s.doc)
  const aiOpen = useStore(s => s.ai.open)
  const canUndo = useStore((s) => s.past.length > 0)
  const canRedo = useStore((s) => s.future.length > 0)
  const fileRef = useRef<HTMLInputElement>(null)

  const { suite } = useSuite()

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      if (!isValidDoc(parsed)) throw new Error('invalid')
      replaceDoc({ ...parsed, name: parsed.name || '' })
      showToastKey('toast.imported')
    } catch {
      showToastKey('toast.importFailed')
    }
  }

  return (
    <header className="topbar">
      <div className="brand">
        <svg width="29" height="29" viewBox="0 0 32 32" aria-hidden="true"><path fill="#4145ff" d="M3 12 13 2h10l7 7-6 6-5-5h-3l-6 6 6 6h3l5-5 6 6-7 7H13L3 20Z"/><path fill="#828aff" d="m3 12 7 4 6 6-3 8L3 20Z"/><path fill="#6469ff" d="m13 30 3-8h3l5-5 6 6-7 7Z"/></svg>
        {!compact && <span className="brand-name">{t('app.name')}</span>}
      </div>

      <input
        className="doc-name"
        value={doc.name}
        placeholder={t('app.untitled')}
        onChange={(e) => setDocName(e.target.value)}
        spellCheck={false}
        aria-label={t('app.untitled')}
      />

      <div className="top-spacer" />

      <div className="top-actions">
        <IconButton
          icon="undo"
          label={t('topbar.undo')}
          onClick={undo}
          disabled={!canUndo}
        />
        <IconButton
          icon="redo"
          label={t('topbar.redo')}
          onClick={redo}
          disabled={!canRedo}
        />

        {!compact && <span className="top-sep" />}

        <Dropdown
          trigger={(_open, toggle) => (
            <button className="ghost-btn lang-btn" onClick={toggle} title={t('topbar.language')}>
              <Icon name="globe" size={17} />
              {!compact && <span>{locale === 'zh-CN' ? '中文' : 'EN'}</span>}
            </button>
          )}
        >
          <MenuItem
            icon={locale === 'zh-CN' ? 'check' : undefined}
            onClick={() => {
              if (locale !== 'zh-CN') {
                setLocale('zh-CN')
                showToastKey('toast.languageSwitched')
              }
            }}
          >
            {t('lang.zh')}
          </MenuItem>
          <MenuItem
            icon={locale === 'en-US' ? 'check' : undefined}
            onClick={() => {
              if (locale !== 'en-US') {
                setLocale('en-US')
                showToastKey('toast.languageSwitched')
              }
            }}
          >
            {t('lang.en')}
          </MenuItem>
        </Dropdown>

        {!compact && (
          <>
          <button className="ghost-btn props-toggle" aria-pressed={propsOpen} title={t('props.title')} onClick={toggleProps}>
            <Icon name="sliders" size={16} />{t('props.title')}
          </button>
          <button className="ai-trigger" aria-pressed={aiOpen} onClick={toggleAi} title={t(aiOpen ? 'ai.close' : 'ai.open')}>
            <Icon name="wand" size={16} />
            <span>{t('ai.title')}</span>
          </button></>
        )}

        {compact ? (
          <IconButton
            icon="more"
            label={t('topbar.export')}
            onClick={() => openSheet('more')}
          />
        ) : (
          <>
            <Dropdown
              trigger={(_open, toggle) => (
                <button className="primary-btn" onClick={toggle}>
                  <Icon name="download" size={16} />
                  <span>{t('topbar.export')}</span>
                  <Icon name="chevronDown" size={14} />
                </button>
              )}
            >
              <MenuItem icon="download" onClick={() => openExport('png')}>
                {t('topbar.exportPng')}
              </MenuItem>
              {!!suite.length && <MenuItem icon="download" onClick={() => openExport('zip')}>
                {t('topbar.exportSuite')} · {suite.length}
              </MenuItem>}
              <MenuItem icon="download" onClick={() => openExport('svg')}>
                {t('topbar.exportSvg')}
              </MenuItem>
              {!!suite.length && <MenuItem icon="download" onClick={() => openExport('svgzip')}>
                {t('topbar.exportSvgSuite')} · {suite.length}
              </MenuItem>}
              <MenuItem icon="download" onClick={() => openExport('json')}>
                {t('topbar.exportJson')}
              </MenuItem>
              <MenuItem icon="upload" onClick={() => fileRef.current?.click()}>
                {t('topbar.importJson')}
              </MenuItem>
            </Dropdown>

            <IconButton icon="help" label={t('topbar.help')} onClick={() => setModal({ type: 'help' })} />

            <Dropdown
              trigger={(_open, toggle) => (
                <IconButton icon="more" label={t('common.more')} onClick={toggle} />
              )}
            >
              <MenuItem icon="upload" onClick={() => fileRef.current?.click()}>
                {t('topbar.importJson')}
              </MenuItem>
              <MenuItem icon="help" onClick={() => setModal({ type: 'help' })}>
                {t('help.title')}
              </MenuItem>
              <MenuItem icon="trash" danger onClick={() => setModal({ type: 'clear' })}>
                {t('topbar.clear')}
              </MenuItem>
            </Dropdown>
          </>
        )}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={handleImportFile}
      />
    </header>
  )
}
