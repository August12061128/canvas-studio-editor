import { useState } from 'react'
import { useT } from '../i18n'
import type { DictKey } from '../i18n/dict'
import { skillLibrary } from '../data/skills'
import { templateCategories } from '../data/templates'
import type { TemplateCategory } from '../types'
import { Icon } from './Icons'
import { SkillCard } from './SkillCard'

export function IdeaGallery({ mode }: { mode: 'panel' | 'full' }) {
  const { t } = useT()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'all' | TemplateCategory>('all')

  const q = query.trim().toLowerCase()
  const matched = skillLibrary.filter((entry) => {
    const inCat = category === 'all' || entry.category === category
    const inQuery =
      !q ||
      entry.title['zh-CN'].toLowerCase().includes(q) ||
      entry.title['en-US'].toLowerCase().includes(q) ||
      entry.skill.keywords.some((tag) => tag.toLowerCase().includes(q)) ||
      entry.tags.some((tag) => tag.toLowerCase().includes(q))
    return inCat && inQuery
  })

  const reset = () => {
    setQuery('')
    setCategory('all')
  }

  return (
    <div className={`gallery idea-gallery ${mode}`}>
      <div className="gallery-head">
        <div>
          <h3>{t('insp.title')}</h3>
          <p>{t('ideas.subtitle')}</p>
        </div>
      </div>

      <div className="search-box">
        <Icon name="search" size={15} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('ideas.search')}
          aria-label={t('ideas.search')}
        />
        {query && (
          <button
            className="search-clear"
            onClick={() => setQuery('')}
            aria-label={t('common.close')}
          >
            <Icon name="close" size={13} />
          </button>
        )}
      </div>

      <div className="chips scroll">
        {(['all', ...templateCategories] as const).map((cat) => (
          <button
            key={cat}
            className={`chip ${category === cat ? 'active' : ''}`}
            onClick={() => setCategory(cat)}
          >
            {t(`cat.${cat}` as DictKey)}
          </button>
        ))}
      </div>

      <div className="idea-count">{t('ideas.countSkills', { n: matched.length })}</div>

      {matched.length === 0 ? (
        <div className="gallery-empty">
          <div>{t('common.noResults')}</div>
          <button className="ghost-btn" onClick={reset}>
            {t('templates.clearFilters')}
          </button>
        </div>
      ) : (
        <div className={`masonry idea-masonry ${mode}`}>
          {matched.map((entry) => (
            <SkillCard key={entry.id} entry={entry} />
          ))}
        </div>
      )}
    </div>
  )
}
