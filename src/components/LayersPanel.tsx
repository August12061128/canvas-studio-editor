import { useT } from '../i18n'
import {
  deleteSelection,
  reorderSelection,
  setSelection,
  toggleHidden,
  toggleLock,
  toggleSelection,
  useStore,
} from '../store'
import type { Element, ElementType } from '../types'
import type { DictKey } from '../i18n/dict'
import { Icon, type IconName } from './Icons'
import { IconButton } from './ui'

const typeKey: Record<ElementType, DictKey> = {
  rect: 'element.rect',
  ellipse: 'element.ellipse',
  text: 'element.text',
  image: 'element.image',
}

const typeIcon: Record<ElementType, IconName> = {
  rect: 'rect',
  ellipse: 'ellipse',
  text: 'text',
  image: 'image',
}

export function LayersPanel({ sheet = false }: { sheet?: boolean }) {
  const { t,locale } = useT()
  const elements = useStore((s) => s.doc.elements)
  const selection = useStore((s) => s.selection)
  const reversed = [...elements].reverse()

  const grouped = new Map<string,Element[]>()
  const zh = locale==='zh-CN'
  for (const el of reversed) {
    const name=el.name||''
    const group=/^(Tab |Home indicator|Sidebar|Nav )/.test(name)?(zh?'导航栏':'Navigation'):
      /^(Signal|Wifi|Battery|Status time)/.test(name)?(zh?'状态栏':'Status'):
      /^(App name|Hero |Screen title|Avatar|Button)/.test(name)?(zh?'标题与操作':'Header'):
      /^Stat /.test(name)?(zh?'统计卡片':'Stats'):
      /^Background/.test(name)?(zh?'背景':'Background'):(zh?'内容':'Content')
    if(!grouped.has(group)) grouped.set(group,[])
    grouped.get(group)!.push(el)
  }
  return (
    <div className={`layers ${sheet ? 'in-sheet' : ''}`}>
      <div className="layers-head">
        <span className="layers-title">{t('layers.title')}</span>
        <div className="layers-actions">
          <IconButton
            icon="backward"
            label={t('arrange.backward')}
            disabled={!selection.length}
            onClick={() => reorderSelection('backward')}
          />
          <IconButton
            icon="forward"
            label={t('arrange.forward')}
            disabled={!selection.length}
            onClick={() => reorderSelection('forward')}
          />
          <IconButton
            icon="front"
            label={t('arrange.front')}
            disabled={!selection.length}
            onClick={() => reorderSelection('front')}
          />
          <IconButton
            icon="back"
            label={t('arrange.back')}
            disabled={!selection.length}
            onClick={() => reorderSelection('back')}
          />
          <IconButton
            icon="trash"
            label={t('common.delete')}
            disabled={!selection.length}
            onClick={deleteSelection}
          />
        </div>
      </div>

      <div className="layers-list">
        {reversed.length === 0 && <div className="layers-empty">{t('layers.empty')}</div>}
        {Array.from(grouped,([group,items])=><details className="layer-group" key={group} open={items.some(el=>selection.includes(el.id)) || grouped.size===1 || items.length<5}>
          <summary><Icon name="folder" size={14}/> {group} <small>{items.length}</small></summary>
          {items.map((el) => {
          const index = elements.indexOf(el)
          const selected = selection.includes(el.id)
          return (
            <div
              key={el.id}
              className={`layer-row ${selected ? 'selected' : ''} ${el.hidden ? 'is-hidden' : ''}`}
              onClick={(e) => {
                if (e.shiftKey) toggleSelection(el.id)
                else setSelection([el.id])
              }}
            >
              <span className="layer-icon">
                <Icon name={typeIcon[el.type]} size={15} />
              </span>
              <span className="layer-name" title={el.name}>
                {el.type==='text' ? el.text.split('\n')[0] : zh && /^[a-z ]+$/i.test(el.name||'') ? `${t(typeKey[el.type])} · ${index+1}` : el.name || t(typeKey[el.type])}
              </span>
              {el.locked && (
                <span className="layer-badge" title={t('layers.locked')}>
                  <Icon name="lock" size={12} />
                </span>
              )}
              <button
                type="button"
                className="layer-mini"
                title={el.hidden ? t('layers.show') : t('layers.hide')}
                aria-label={el.hidden ? t('layers.show') : t('layers.hide')}
                onClick={(e) => {
                  e.stopPropagation()
                  toggleHidden(el.id)
                }}
              >
                <Icon name={el.hidden ? 'eyeOff' : 'eye'} size={14} />
              </button>
              <button
                type="button"
                className="layer-mini"
                title={el.locked ? t('layers.unlock') : t('layers.lock')}
                aria-label={el.locked ? t('layers.unlock') : t('layers.lock')}
                onClick={(e) => {
                  e.stopPropagation()
                  toggleLock(el.id)
                }}
              >
                <Icon name={el.locked ? 'lock' : 'unlock'} size={14} />
              </button>
            </div>
          )
        })}</details>)}
      </div>
    </div>
  )
}
