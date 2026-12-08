import { useEffect, useState } from 'react'
import { useT } from '../i18n'
import {
  applyTemplate,
  clearCanvas,
  createBoard,
  deleteBoard,
  saveInspiration,
  setActiveBoardId,
  setModal,
  toggleSaveInspiration,
  useStore,
} from '../store'
import { templates } from '../data/templates'
import { skillById } from '../data/skills'
import { motifLabel } from '../lib/motifs'
import { useAiSkill } from '../ai/controller'
import { Modal, IconButton } from './ui'
import { Icon } from './Icons'

function HelpModal({ onClose }: { onClose: () => void }) {
  const { t } = useT()
  const gestures: [string, string][] = [
    [t('help.dragMove'), 'Drag'],
    [t('help.scale'), 'Drag corner'],
    [t('help.rotate'), 'Drag handle'],
    [t('help.editText'), 'Double-click'],
    [t('help.pan'), 'Space + Drag'],
    [t('help.zoom'), 'Scroll'],
    [t('help.multiSelect'), 'Shift + Click'],
    [t('help.marquee'), 'Drag'],
  ]
  const shortcuts: [string, string][] = [
    [t('help.undoRedo'), '⌘/Ctrl + Z'],
    [t('help.duplicate'), '⌘/Ctrl + D'],
    [t('help.delete'), 'Del'],
    [t('help.selectAll'), '⌘/Ctrl + A'],
    [t('help.nudge'), '← ↑ ↓ →'],
    [t('help.nudgeShift'), 'Shift + Arrows'],
    [t('help.fit'), 'Shift + 1'],
    [t('help.zoom100'), 'Shift + 0'],
  ]

  return (
    <Modal
      title={t('help.title')}
      onClose={onClose}
      wide
      footer={
        <button className="primary-btn" onClick={onClose}>
          {t('help.gotIt')}
        </button>
      }
    >
      <div className="help-columns">
        <section>
          <h4>{t('help.gestures')}</h4>
          <div className="help-list">
            {gestures.map(([label, key]) => (
              <div className="help-row" key={label}>
                <span>{label}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h4>{t('help.shortcuts')}</h4>
          <div className="help-list">
            {shortcuts.map(([label, key]) => (
              <div className="help-row" key={label}>
                <span>{label}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="help-mobile-tip">
        <strong>{t('help.mobileTitle')}</strong>
        <span>{t('help.mobileHint')}</span>
      </div>
    </Modal>
  )
}

function ClearModal({ onClose }: { onClose: () => void }) {
  const { t } = useT()
  return (
    <Modal
      title={t('confirm.clearTitle')}
      onClose={onClose}
      footer={
        <>
          <button className="ghost-btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="danger-btn solid" onClick={clearCanvas}>
            {t('confirm.clearAction')}
          </button>
        </>
      }
    >
      <p className="modal-text">{t('confirm.clearDesc')}</p>
    </Modal>
  )
}

function TemplateUseModal({ templateId, onClose }: { templateId: string; onClose: () => void }) {
  const { t, locale } = useT()
  const tpl = templates.find((x) => x.id === templateId)
  if (!tpl) return null
  return (
    <Modal
      title={t('templates.notEmptyTitle')}
      onClose={onClose}
      footer={
        <>
          <button className="ghost-btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="ghost-btn" onClick={() => applyTemplate(tpl, 'append')}>
            {t('templates.append')}
          </button>
          <button className="primary-btn" onClick={() => applyTemplate(tpl, 'replace')}>
            {t('templates.replace')}
          </button>
        </>
      }
    >
      <p className="modal-text">{t('templates.notEmptyDesc')}</p>
      <div className="mini-preview">
        <img src={tpl.cover} alt="" />
        <span>{tpl.title[locale]}</span>
      </div>
    </Modal>
  )
}

function TemplatePreviewModal({ templateId, onClose }: { templateId: string; onClose: () => void }) {
  const { t, locale } = useT()
  const count = useStore((s) => s.doc.elements.length)
  const tpl = templates.find((x) => x.id === templateId)
  if (!tpl) return null
  return (
    <Modal
      title={tpl.title[locale]}
      onClose={onClose}
      wide
      className="template-preview-modal"
      footer={
        <>
          <button className="ghost-btn" onClick={onClose}>
            {t('common.close')}
          </button>
          <button
            className="primary-btn"
            onClick={() => {
              if (count === 0) applyTemplate(tpl, 'append')
              else setModal({ type: 'templateUse', templateId: tpl.id })
            }}
          >
            <Icon name="plus" size={16} />
            {t('templates.use')}
          </button>
        </>
      }
    >
      <div className="template-preview-cover">
        <img src={tpl.cover} alt="" />
      </div>
      <p className="modal-text">{tpl.description[locale]}</p>
      <div className="template-preview-meta">
        <span>{t(`cat.${tpl.category}` as any)}</span>
        <span>{t('templates.elements', { n: tpl.elements.length })}</span>
        <span>
          {tpl.artboard.w} × {tpl.artboard.h}
        </span>
      </div>
    </Modal>
  )
}

function SkillModal({ entryId, onClose }: { entryId: string; onClose: () => void }) {
  const { t, locale } = useT()
  const entry = skillById(entryId)
  const saved = useStore((s) => s.library.savedIds.includes(entryId))
  if (!entry) return null
  const { skill } = entry
  const p = skill.palette

  return (
    <Modal
      title={entry.title[locale]}
      onClose={onClose}
      wide
      className="inspiration-modal skill-modal"
      footer={
        <>
          <button
            className={`ghost-btn ${saved ? 'saved-btn' : ''}`}
            onClick={() => toggleSaveInspiration(entry.id)}
          >
            <Icon name={saved ? 'heartFilled' : 'heart'} size={16} />
            {saved ? t('insp.saved') : t('insp.save')}
          </button>
          <button className="ghost-btn" onClick={() => setModal({ type: 'saveToBoard', inspirationId: entry.id })}>
            <Icon name="folder" size={16} />
            {t('insp.saveTo')}
          </button>
          <button
            className="primary-btn ai-use-btn"
            onClick={() => {
              onClose()
              useAiSkill(skill)
            }}
          >
            <Icon name="wand" size={16} />
            {t('ai.useSkill')}
          </button>
        </>
      }
    >
      <div className="inspiration-modal-body">
        <div className="inspiration-image">
          <img src={entry.thumbUrl} alt={entry.title[locale]} />
        </div>
        <div className="inspiration-info">
          <div className="inspiration-source">{t(`cat.${entry.category}` as any)}</div>
          <h3>{skill.name[locale]}</h3>
          <div className="inspiration-tags">
            {skill.keywords.slice(0, 6).map((tag, i) => (
              <span key={`${tag}-${i}`}>#{tag}</span>
            ))}
          </div>
          <p className="skill-summary">{skill.summary?.[locale]}</p>
          {skill.typography?.[locale] && (
            <div className="skill-line">
              <span>{t('ai.skillTypography')}</span>
              <p>{skill.typography[locale]}</p>
            </div>
          )}
          {skill.spacing?.[locale] && (
            <div className="skill-line">
              <span>{t('ai.skillSpacing')}</span>
              <p>{skill.spacing[locale]}</p>
            </div>
          )}
          {!!skill.motifs?.length && (
            <div className="skill-line">
              <span>{t('ai.skillMotifs')}</span>
              <p>{skill.motifs.slice(0, 6).map((motif) => motifLabel(motif, locale)).join(' · ')}</p>
            </div>
          )}
          <div className="insp-skill">
            <Icon name="wand" size={14} />
            <span>{t('ai.skillPalette')}</span>
            <span className="insp-skill-dots" aria-hidden="true">
              <i style={{ background: p.accent }} />
              <i style={{ background: p.accent2 }} />
              <i style={{ background: p.bg2 }} />
              <i style={{ background: p.panel }} />
            </span>
          </div>
        </div>
      </div>
    </Modal>
  )
}

function SaveToBoardModal({
  inspirationId,
  onClose,
}: {
  inspirationId: string
  onClose: () => void
}) {
  const { t } = useT()
  const library = useStore((s) => s.library)
  const [name, setName] = useState('')

  return (
    <Modal
      title={t('insp.saveToTitle')}
      onClose={onClose}
      footer={
        <>
          <button className="ghost-btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            className="primary-btn"
            disabled={!name.trim()}
            onClick={() => {
              const id = createBoard(name)
              saveInspiration(inspirationId, id)
              onClose()
            }}
          >
            {t('common.create')}
          </button>
        </>
      }
    >
      <button
        className="board-option"
        onClick={() => {
          saveInspiration(inspirationId)
          onClose()
        }}
      >
        <Icon name="heart" size={16} />
        <span>{t('insp.allSaved')}</span>
        <span className="board-option-count">{library.savedIds.length}</span>
      </button>
      {library.boards.map((board) => (
        <button
          key={board.id}
          className="board-option"
          onClick={() => {
            saveInspiration(inspirationId, board.id)
            onClose()
          }}
        >
          <Icon name="folder" size={16} />
          <span>{board.name}</span>
          <span className="board-option-count">{board.itemIds.length}</span>
        </button>
      ))}
      <div className="board-create-row">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('insp.boardNamePlaceholder')}
          autoFocus
        />
      </div>
    </Modal>
  )
}

function BoardCreateModal({ onClose }: { onClose: () => void }) {
  const { t } = useT()
  const [name, setName] = useState('')
  return (
    <Modal
      title={t('insp.newBoard')}
      onClose={onClose}
      footer={
        <>
          <button className="ghost-btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            className="primary-btn"
            disabled={!name.trim()}
            onClick={() => {
              const id = createBoard(name)
              setActiveBoardId(id)
              onClose()
            }}
          >
            {t('common.create')}
          </button>
        </>
      }
    >
      <input
        className="text-input"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t('insp.boardNamePlaceholder')}
        autoFocus
        onKeyDown={(e) => {
          if (e.key === 'Enter' && name.trim()) {
            const id = createBoard(name)
            setActiveBoardId(id)
            onClose()
          }
        }}
      />
    </Modal>
  )
}

function DeleteBoardModal({
  boardId,
  onClose,
}: {
  boardId: string
  onClose: () => void
}) {
  const { t } = useT()
  const board = useStore((s) => s.library.boards.find((b) => b.id === boardId))
  return (
    <Modal
      title={t('confirm.deleteBoardTitle')}
      onClose={onClose}
      footer={
        <>
          <button className="ghost-btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="danger-btn solid" onClick={() => deleteBoard(boardId)}>
            {t('common.delete')}
          </button>
        </>
      }
    >
      <p className="modal-text">{t('confirm.deleteBoardDesc')}</p>
      {board && <div className="modal-board-name">{board.name}</div>}
    </Modal>
  )
}

export function Modals() {
  const modal = useStore((s) => s.ui.modal)
  const { t } = useT()
  if (!modal) return null
  const close = () => setModal(null)

  if (modal.type === 'help') return <HelpModal onClose={close} />
  if (modal.type === 'clear') return <ClearModal onClose={close} />
  if (modal.type === 'templateUse')
    return <TemplateUseModal templateId={modal.templateId} onClose={close} />
  if (modal.type === 'templatePreview')
    return <TemplatePreviewModal templateId={modal.templateId} onClose={close} />
  if (modal.type === 'skill')
    return <SkillModal entryId={modal.entryId} onClose={close} />
  if (modal.type === 'saveToBoard')
    return <SaveToBoardModal inspirationId={modal.inspirationId} onClose={close} />
  if (modal.type === 'boardCreate') return <BoardCreateModal onClose={close} />
  if (modal.type === 'deleteBoard')
    return <DeleteBoardModal boardId={modal.boardId} onClose={close} />
  return null
}
