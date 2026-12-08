import { fitTextElement } from '../lib/elements'
import { useRef } from 'react'
import { useT } from '../i18n'
import {
  captureSnapshot,
  deleteSelection,
  recordHistory,
  reorderSelection,
  updateElement,
  updateElementsSilent,
  useStore,
} from '../store'
import type { Element, ImageElement, Snapshot, TextElement } from '../types'
import { normalizeAngle } from '../lib/geometry'
import { ColorField, IconButton, NumField, SectionTitle } from './ui'
import { Icon } from './Icons'
import { AlignPanel } from './AlignPanel'

function OpacityControl({
  ids,
  value,
  label,
  onChangeLabel,
}: {
  ids: string[]
  value: number
  label: string
  onChangeLabel: (v: string) => void
}) {
  const before = useRef<Snapshot | null>(null)
  const commit = () => {
    if (before.current) {
      recordHistory(before.current)
      before.current = null
    }
  }
  return (
    <div className="slider-field">
      <div className="slider-head">
        <span>{label}</span>
        <span className="slider-value">{Math.round(value * 100)}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onPointerDown={() => {
          before.current = captureSnapshot()
        }}
        onChange={(e) => {
          const v = Number(e.target.value) / 100
          updateElementsSilent(ids, { opacity: v })
          onChangeLabel(`${Math.round(v * 100)}%`)
        }}
        onPointerUp={commit}
        onBlur={commit}
        aria-label={label}
      />
    </div>
  )
}

export function PropertiesPanel({ sheet = false, onClose }: { sheet?: boolean; onClose?: () => void }) {
  const { t, locale } = useT()
  const elements = useStore((s) => s.doc.elements)
  const selection = useStore((s) => s.selection)
  const selected: Element[] = elements.filter((e) => selection.includes(e.id))
  const imageRef = useRef<HTMLInputElement>(null)

  const closeButton = onClose && (
    <button className="icon-btn props-close" aria-label={t('common.close') + ' · ' + t('props.title')} onClick={onClose}>
      <Icon name="close" size={16} />
    </button>
  )

  if (!selected.length) {
    return (
      <div className={`properties empty ${sheet ? 'in-sheet' : ''}`}>
        {closeButton}
        <div className="props-empty-icon">
          <Icon name="sliders" size={28} />
        </div>
        <div className="props-empty-title">{t('props.noSelection')}</div>
        <div className="props-empty-desc">{t('props.noSelectionHint')}</div>
      </div>
    )
  }

  if (selected.length > 1) {
    const ids = selected.map((e) => e.id)
    return (
      <div className={`properties ${sheet ? 'in-sheet' : ''}`}>
        {closeButton}
        <div className="props-head">
          {!sheet && <span className="props-title">{t('props.title')}</span>}
          <span className="props-count">{t('props.multi', { n: selected.length })}</span>
        </div>
        <div className="props-section">
          <OpacityControl
            ids={ids}
            value={selected[0].opacity}
            label={t('props.opacity')}
            onChangeLabel={() => undefined}
          />
          <SectionTitle>{t('align.title')}</SectionTitle>
          <AlignPanel />
          <SectionTitle>{t('props.arrange')}</SectionTitle>
          <div className="icon-row">
            <IconButton
              icon="backward"
              label={t('arrange.backward')}
              onClick={() => reorderSelection('backward')}
            />
            <IconButton
              icon="forward"
              label={t('arrange.forward')}
              onClick={() => reorderSelection('forward')}
            />
            <IconButton
              icon="front"
              label={t('arrange.front')}
              onClick={() => reorderSelection('front')}
            />
            <IconButton
              icon="back"
              label={t('arrange.back')}
              onClick={() => reorderSelection('back')}
            />
          </div>
          <button type="button" className="danger-btn" onClick={deleteSelection}>
            <Icon name="trash" size={16} />
            {t('common.delete')}
          </button>
        </div>
      </div>
    )
  }

  const el = selected[0]
  const update = (patch: Partial<Element>) => {
    if (el.type==='text' && ['fontFamily','fontWeight','fontSize','lineHeight'].some(k=>k in patch)) {
      updateElement(el.id,fitTextElement({...el,...patch} as TextElement))
    } else updateElement(el.id,patch)
  }
  const isShape = el.type === 'rect' || el.type === 'ellipse'
  const isText = el.type === 'text'
  const isImage = el.type === 'image'
  const textEl = isText ? (el as TextElement) : null
  const imageEl = isImage ? (el as ImageElement) : null

  const handleReplaceImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') update({ src: reader.result })
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className={`properties ${sheet ? 'in-sheet' : ''}`}>
        {closeButton}
      <div className="props-head">
        {!sheet && <span className="props-title">{t('props.title')}</span>}
        <span className="props-count">
          {el.layerName || el.name || t(isText ? 'element.text' : isImage ? 'element.image' : el.type === 'rect' ? 'element.rect' : 'element.ellipse')}
        </span>
      </div>

      <div className="props-section">
        <SectionTitle>{t('props.position')}</SectionTitle>
        <div className="field-grid two">
          <NumField label="X" value={el.x} onChange={(v) => update({ x: v })} />
          <NumField label="Y" value={el.y} onChange={(v) => update({ y: v })} />
        </div>

        <SectionTitle>{t('props.size')}</SectionTitle>
        <div className="field-grid two">
          <NumField
            label="W"
            value={el.w}
            min={8}
            max={4000}
            onChange={(v) => update({ w: v })}
          />
          <NumField
            label="H"
            value={el.h}
            min={8}
            max={4000}
            onChange={(v) => update({ h: v })}
          />
        </div>

        <div className="field-grid two">
          <NumField
            label={t('props.rotation')}
            value={el.rotation}
            min={0}
            max={360}
            suffix="°"
            onChange={(v) => update({ rotation: normalizeAngle(v) })}
          />
        </div>
        <div className="opacity-field">
          <OpacityControl
            ids={[el.id]}
            value={el.opacity}
            label={t('props.opacity')}
            onChangeLabel={() => undefined}
          />
        </div>

        {isShape && (
          <>
            <SectionTitle>{t('props.fill')}</SectionTitle>
            <ColorField label={t('props.fill')} value={'fill' in el ? el.fill : '#000000'} onChange={(v) => update({ fill: v } as Partial<Element>)} />
            <NumField
              label={t('props.strokeWidth')}
              value={'strokeWidth' in el ? el.strokeWidth : 0}
              min={0}
              max={40}
              onChange={(v) => update({ strokeWidth: v } as Partial<Element>)}
            />
            <ColorField
              label={t('props.stroke')}
              value={'stroke' in el ? el.stroke : '#111827'}
              onChange={(v) => update({ stroke: v } as Partial<Element>)}
            />
          </>
        )}

        {(el.type === 'rect' || el.type === 'image') && (
          <div className="field-grid two">
            <NumField
              label={t('props.radius')}
              value={el.radius}
              min={0}
              max={999}
              onChange={(v) => update({ radius: v })}
            />
          </div>
        )}

        {textEl && (
          <>
            <SectionTitle>{t('props.typography')}</SectionTitle>
            <label className="select-field studio-font">{locale==='zh-CN'?'字体':'Font'}
              <select value={textEl.fontFamily || ''} onChange={e=>update({fontFamily:e.target.value})}>
                <option value="">{locale==='zh-CN'?'系统默认':'System'}</option>
                <option value="PingFang SC, sans-serif">PingFang SC · 苹方</option>
                <option value="Songti SC, SimSun, serif">Songti SC · 宋体</option>
                <option value="Kaiti SC, KaiTi, serif">Kaiti SC · 楷体</option>
                <option value="Helvetica Neue, Arial, sans-serif">Helvetica Neue</option>
                <option value="Georgia, serif">Georgia</option>
                <option value="Menlo, monospace">Menlo</option>
              </select>
            </label>
            <div className="field-grid two">
              <NumField
                label={t('props.fontSize')}
                value={textEl.fontSize}
                min={8}
                max={400}
                onChange={(v) => update({ fontSize: v })}
              />
              <label className="select-field">
                <span>{t('props.fontWeight')}</span>
                <select
                  value={textEl.fontWeight}
                  onChange={(e) =>
                    update({ fontWeight: Number(e.target.value) as TextElement['fontWeight'] })
                  }
                >
                  <option value={400}>400</option>
                  <option value={500}>500</option>
                  <option value={600}>600</option>
                  <option value={700}>700</option>
                </select>
              </label>
            </div>
            <div className="field-grid two">
              <NumField
                label={t('props.lineHeight')}
                value={textEl.lineHeight}
                min={0.8}
                max={3}
                step={0.05}
                onChange={(v) => update({ lineHeight: v })}
              />
              <div className="align-inline">
                <span>{t('props.textAlign')}</span>
                <div className="icon-row small">
                  {(['left', 'center', 'right'] as const).map((align) => (
                    <IconButton
                      key={align}
                      icon={align === 'left' ? 'alignLeft' : align === 'center' ? 'alignCenterH' : 'alignRight'}
                      label={align}
                      active={textEl.align === align}
                      onClick={() => update({ align })}
                      size={16}
                    />
                  ))}
                </div>
              </div>
            </div>
            <ColorField label={t('props.color')} value={textEl.color} onChange={(v) => update({ color: v })} />
          </>
        )}

        {imageEl && (
          <>
            <SectionTitle>{t('element.image')}</SectionTitle>
            <button type="button" className="ghost-btn wide" onClick={() => imageRef.current?.click()}>
              <Icon name="image" size={16} />
              {t('props.replaceImage')}
            </button>
            <input
              ref={imageRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleReplaceImage}
            />
          </>
        )}

        {isText && (
          <div className="hint-text">{t('canvas.hint')}</div>
        )}

        <SectionTitle>{t('align.title')}</SectionTitle>
        <AlignPanel />

        <SectionTitle>{t('props.arrange')}</SectionTitle>
        <div className="icon-row">
          <IconButton icon="backward" label={t('arrange.backward')} onClick={() => reorderSelection('backward')} />
          <IconButton icon="forward" label={t('arrange.forward')} onClick={() => reorderSelection('forward')} />
          <IconButton icon="front" label={t('arrange.front')} onClick={() => reorderSelection('front')} />
          <IconButton icon="back" label={t('arrange.back')} onClick={() => reorderSelection('back')} />
        </div>

        <button type="button" className="danger-btn" onClick={deleteSelection}>
          <Icon name="trash" size={16} />
          {t('common.delete')}
        </button>
      </div>
    </div>
  )
}
