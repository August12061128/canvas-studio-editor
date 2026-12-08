import { useT } from '../i18n'
import { layerUnits, alignSelected, distributeSelected, useStore } from '../store'
import type { AlignKind } from '../types'
import { Icon, type IconName } from './Icons'

const alignButtons: { kind: AlignKind; icon: IconName; key: 'align.left' | 'align.centerH' | 'align.right' | 'align.top' | 'align.centerV' | 'align.bottom' }[] = [
  { kind: 'left', icon: 'alignLeft', key: 'align.left' },
  { kind: 'centerH', icon: 'alignCenterH', key: 'align.centerH' },
  { kind: 'right', icon: 'alignRight', key: 'align.right' },
  { kind: 'top', icon: 'alignTop', key: 'align.top' },
  { kind: 'centerV', icon: 'alignCenterV', key: 'align.centerV' },
  { kind: 'bottom', icon: 'alignBottom', key: 'align.bottom' },
]

export function AlignPanel({ className = '' }: { className?: string }) {
  const { t } = useT()
  const count = useStore((s) => s.selection.length)
  const disabled = count === 0
  const distributeDisabled = useStore(s=>layerUnits(s.doc.elements.filter(e=>s.selection.includes(e.id))).length<3)

  return (
    <div className={`align-panel ${className}`}>
      <div className="align-grid">
        {alignButtons.map((btn) => (
          <button
            key={btn.kind}
            type="button"
            className="align-btn"
            disabled={disabled}
            title={t(btn.key)}
            aria-label={t(btn.key)}
            onClick={() => alignSelected(btn.kind)}
          >
            <Icon name={btn.icon} size={18} />
          </button>
        ))}
      </div>
      <div className="align-grid distribute">
        <button
          type="button"
          className="align-btn"
          disabled={distributeDisabled}
          title={t('align.distributeH')}
          aria-label={t('align.distributeH')}
          onClick={() => distributeSelected('h')}
        >
          <Icon name="distributeH" size={18} />
        </button>
        <button
          type="button"
          className="align-btn"
          disabled={distributeDisabled}
          title={t('align.distributeV')}
          aria-label={t('align.distributeV')}
          onClick={() => distributeSelected('v')}
        >
          <Icon name="distributeV" size={18} />
        </button>
      </div>
    </div>
  )
}
