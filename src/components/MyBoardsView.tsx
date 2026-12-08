import { useT } from '../i18n'
import {
  setActiveBoardId,
  setModal,
  useStore,
} from '../store'
import { skillEntryMap } from '../data/skills'
import { Icon } from './Icons'
import { IconButton } from './ui'
import { SkillCard } from './SkillCard'

export function MyBoardsView({ mode }: { mode: 'panel' | 'full' }) {
  const { t } = useT()
  const library = useStore((s) => s.library)
  const activeBoardId = useStore((s) => s.ui.activeBoardId)
  const map = skillEntryMap

  if (activeBoardId) {
    const board = library.boards.find((b) => b.id === activeBoardId)
    if (board) {
      const items = board.itemIds.map((id) => map.get(id)).filter(Boolean)
      return (
        <div className={`gallery my-gallery ${mode}`}>
          <div className="board-detail-head">
            <IconButton
              icon="chevronLeft"
              label={t('common.back')}
              onClick={() => setActiveBoardId(null)}
            />
            <div className="board-detail-title">
              <h3>{board.name}</h3>
              <span>{t('insp.boardCount', { n: items.length })}</span>
            </div>
            <IconButton
              icon="trash"
              label={t('insp.deleteBoard')}
              onClick={() => setModal({ type: 'deleteBoard', boardId: board.id })}
            />
          </div>
          {items.length === 0 ? (
            <div className="gallery-empty">
              <div className="empty-icon small">
                <Icon name="folder" size={22} />
              </div>
              <div>{t('insp.emptyBoard')}</div>
            </div>
          ) : (
            <div className={`masonry ${mode}`}>
              {items.map(
                (item) =>
                  item && (
                    <SkillCard
                      key={item.id}
                      entry={item}
                      removeBoardId={board.id}
                    />
                  ),
              )}
            </div>
          )}
        </div>
      )
    }
  }

  const savedItems = library.savedIds.map((id) => map.get(id)).filter(Boolean)

  return (
    <div className={`gallery my-gallery ${mode}`}>
      <div className="gallery-head">
        <div>
          <h3>{t('insp.my')}</h3>
          <p>{t('insp.savedCount', { n: library.savedIds.length })}</p>
        </div>
        <button className="ghost-btn small" onClick={() => setModal({ type: 'boardCreate' })}>
          <Icon name="plus" size={14} />
          {t('insp.newBoard')}
        </button>
      </div>

      {library.boards.length > 0 && (
        <div className="boards-row">
          {library.boards.map((board) => {
            const first = board.itemIds
              .map((id) => map.get(id))
              .find((x) => !!x)
            return (
              <button
                key={board.id}
                className="board-card"
                onClick={() => setActiveBoardId(board.id)}
              >
                <div className="board-cover">
                  {first ? (
                    <img src={first.thumbUrl} alt="" draggable={false} />
                  ) : (
                    <Icon name="folder" size={22} />
                  )}
                </div>
                <div className="board-name">{board.name}</div>
                <div className="board-count">
                  {t('insp.boardCount', { n: board.itemIds.length })}
                </div>
              </button>
            )
          })}
        </div>
      )}

      <div className="section-row">
        <span>{t('insp.allSaved')}</span>
        <span className="section-count">{library.savedIds.length}</span>
      </div>

      {savedItems.length === 0 ? (
        <div className="gallery-empty">
          <div className="empty-icon small">
            <Icon name="heart" size={22} />
          </div>
          <div>{t('insp.emptySaved')}</div>
        </div>
      ) : (
        <div className={`masonry ${mode}`}>
          {savedItems.map(
            (item) => item && <SkillCard key={item.id} entry={item} />,
          )}
        </div>
      )}
    </div>
  )
}
