import { useT } from '../i18n'
import type { DictKey } from '../i18n/dict'
import { removeFromBoard, setModal, toggleSaveInspiration, useStore } from '../store'
import type { SkillEntry } from '../data/skills'
import { Icon } from './Icons'

export function SkillCard({
  entry,
  removeBoardId,
}: {
  entry: SkillEntry
  removeBoardId?: string
}) {
  const { t, locale } = useT()
  const saved = useStore((s) => s.library.savedIds.includes(entry.id))

  return (
    <div
      className="insp-card skill-card"
      role="button"
      tabIndex={0}
      onClick={() => setModal({ type: 'skill', entryId: entry.id })}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          setModal({ type: 'skill', entryId: entry.id })
        }
      }}
    >
      <img src={entry.thumbUrl} alt="" loading="lazy" draggable={false} />
      <div className="insp-meta">
        <span className="insp-title">{entry.title[locale]}</span>
        <span className="insp-source">{t(`cat.${entry.category}` as DictKey)}</span>
      </div>
      <button
        className={`insp-heart ${saved ? 'saved' : ''}`}
        aria-label={saved ? t('insp.saved') : t('insp.save')}
        onClick={(e) => {
          e.stopPropagation()
          toggleSaveInspiration(entry.id)
        }}
      >
        <Icon name={saved ? 'heartFilled' : 'heart'} size={16} />
      </button>
      {removeBoardId && (
        <button
          className="insp-remove"
          aria-label={t('insp.remove')}
          title={t('insp.remove')}
          onClick={(e) => {
            e.stopPropagation()
            removeFromBoard(removeBoardId, entry.id)
          }}
        >
          <Icon name="close" size={13} />
        </button>
      )}
    </div>
  )
}
