import { useT } from '../i18n'
import {
  closeReference,
  setReferenceOpacity,
  setReferenceScale,
  useStore,
} from '../store'
import { inspirations } from '../data/inspirations'
import { IconButton, SliderField } from './ui'

export function ReferencePanel() {
  const { t } = useT()
  const id = useStore((s) => s.ui.referenceId)
  const opacity = useStore((s) => s.ui.referenceOpacity)
  const scale = useStore((s) => s.ui.referenceScale)

  if (!id) return null
  const item = inspirations.find((i) => i.id === id)
  if (!item) return null

  return (
    <div className="reference-panel canvas-ui">
      <div className="ref-head">
        <span className="ref-title">
          <span className="ref-dot" />
          {t('insp.referenceTitle')}
        </span>
        <IconButton
          icon="close"
          label={t('insp.closeReference')}
          onClick={closeReference}
        />
      </div>
      <div className="ref-image-wrap">
        <img
          src={item.thumbUrl}
          alt=""
          style={{ opacity, transform: `scale(${scale})` }}
          draggable={false}
        />
      </div>
      <SliderField
        label={t('insp.referenceOpacity')}
        value={Math.round(opacity * 100)}
        min={5}
        max={100}
        onChange={(v) => setReferenceOpacity(v / 100)}
        format={(v) => `${v}%`}
      />
      <SliderField
        label={t('insp.referenceScale')}
        value={Math.round(scale * 100)}
        min={20}
        max={200}
        onChange={(v) => setReferenceScale(v / 100)}
        format={(v) => `${v}%`}
      />
      <div className="ref-note">{t('insp.referenceNote')}</div>
    </div>
  )
}
