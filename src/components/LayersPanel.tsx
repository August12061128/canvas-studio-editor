import { useState, type ReactNode } from 'react'
import { renameLayer, groupSelection, ungroupSelection, layerUnits, toggleGroupLock, selectChild } from '../store'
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

  const zh = locale==='zh-CN'
  const [multi,setMulti]=useState(false)
  const [editing,setEditing]=useState<string|null>(null)
  const rename=zh?'重命名':'Rename'
  function editor(id:string,label:string,group:boolean) {
    const key=(group?'group:':'layer:')+id
    const begin=()=>setEditing(key)
    const action=<button type="button" className="layer-mini rename-action" title={rename} aria-label={rename+' '+label}
      onClick={e=>{e.stopPropagation();e.preventDefault();begin()}}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/></svg>
    </button>
    const input=editing===key && <input key={key} className="layer-rename" aria-label={rename}
      defaultValue={label} autoFocus maxLength={64} onFocus={e=>e.target.select()}
      onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}
      onKeyDown={e=>{
        e.stopPropagation()
        if(e.nativeEvent.isComposing || e.keyCode===229)return
        if(e.key==='Escape'){e.preventDefault();e.currentTarget.dataset.cancel='1';e.currentTarget.blur()}
        if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
      }}
      onBlur={e=>{
        const value=e.currentTarget.value.trim()
        if(!e.currentTarget.dataset.cancel && value && value!==label) renameLayer(id,value,group)
        setEditing(old=>old===key?null:old)
      }}/>
    return {begin,action,input}
  }
  const roots=layerUnits(reversed)
  const picked=roots.filter(u=>u.some(e=>selection.includes(e.id)))
  const canGroup=picked.length>=2 && picked.every(u=>u.every(e=>!e.locked&&!e.hidden))
  const canSplit=picked.some(u=>u[0].groupPath?.length) && !picked.some(u=>u.some(e=>e.locked))
  const tree=(list:Element[],depth:number):ReactNode=>layerUnits(list,depth).map((items,i)=>{
    const el=items[0]
    const id=el.groupPath?.[depth]
    if(id){
      const label=el.groupNames?.[id] || (zh?'组合 ':'Group ')+(i+1)
      const field=editor(id,label,true)
      const locked=items.some(e=>e.groupLocks?.includes(id))
      const active=items.some(e=>selection.includes(e.id))
      return <details key={id} className="layer-group real-group" open={active}>
        <summary>
          {field.input || <><button className="group-name" title={label} onDoubleClick={field.begin} aria-pressed={active} onClick={e=>{
            e.preventDefault()
            const member=items.find(x=>!x.locked&&!x.hidden)
            if(!member)return
            if(e.shiftKey||multi)toggleSelection(member.id)
            else if(depth) selectChild(member.id,id)
            else setSelection([member.id])
            e.currentTarget.closest('details')!.open=true
          }}><Icon name="folder" size={14}/> <span>{label}</span><b>{items.length}</b></button>{field.action}</>}
          <button className="layer-mini" title={locked?t('layers.unlock'):t('layers.lock')} onClick={e=>{e.preventDefault();toggleGroupLock(id)}}><Icon name={locked?'lock':'unlock'} size={14}/></button>
          <button className="split-group" disabled={items.some(x=>x.locked)} onClick={e=>{e.preventDefault();ungroupSelection(id)}}>{zh?'解组':'Split'}</button>
        </summary>
        <div className="group-children">{tree(items,depth+1)}</div>
      </details>
    }
          const index = elements.indexOf(el)
          const label=el.layerName || (el.type==='text' ? el.text.split('\n')[0] : zh && /^[a-z ]+$/i.test(el.name||'') ? `${t(typeKey[el.type])} · ${index+1}` : el.name || t(typeKey[el.type])) || t(typeKey[el.type])
          const field=editor(el.id,label,false)
          const selected = selection.includes(el.id)
          return (
            <div
              key={el.id}
              className={`layer-row ${selected ? 'selected' : ''} ${el.hidden ? 'is-hidden' : ''}`}
              onClick={(e) => {
                if (el.locked || el.hidden) return
                if (e.shiftKey || multi) toggleSelection(el.id)
                else if(depth) selectChild(el.id)
                else setSelection([el.id])
              }}
            >
              <span className="layer-icon">
                <Icon name={typeIcon[el.type]} size={15} />
              </span>
              {field.input || <><span className="layer-name" title={label} onDoubleClick={field.begin}>{label}</span>{field.action}</>}
              <button
                type="button"
                className="layer-mini"
                disabled={el.locked}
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
                disabled={!!el.groupLocks?.length}
                title={el.groupLocks?.length ? (zh?"请先解锁父组":"Unlock parent first") : el.locked ? t('layers.unlock') : t('layers.lock')}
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
  })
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
        <div className="group-actions">
          <button aria-pressed={multi} onClick={()=>setMulti(!multi)}>{zh?'多选':'Multi'}</button>
          <button title="Ctrl / ⌘ G" disabled={!canGroup} onClick={groupSelection}>{zh?'组合':'Group'}</button>
          <button title="Ctrl / ⌘ Shift G" disabled={!canSplit} onClick={()=>ungroupSelection()}>{zh?'解组':'Ungroup'}</button>
        </div>
        {tree(reversed,0)}
      </div>
    </div>
  )
}
