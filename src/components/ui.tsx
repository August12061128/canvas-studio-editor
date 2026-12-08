import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { Icon, type IconName } from './Icons'

export function IconButton({
  icon,
  label,
  onClick,
  active,
  disabled,
  size = 18,
  className = '',
  danger,
  onPointerDown,
}: {
  icon: IconName
  label: string
  onClick?: () => void
  active?: boolean
  disabled?: boolean
  size?: number
  className?: string
  danger?: boolean
  onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void
}) {
  return (
    <button
      type="button"
      className={`icon-btn ${active ? 'active' : ''} ${danger ? 'danger' : ''} ${className}`}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      onPointerDown={onPointerDown}
    >
      <Icon name={icon} size={size} />
    </button>
  )
}

export function Dropdown({
  trigger,
  children,
  align = 'right',
  closeOnSelect = true,
  width,
}: {
  trigger: (open: boolean, toggle: () => void) => ReactNode
  children: ReactNode
  align?: 'left' | 'right'
  closeOnSelect?: boolean
  width?: number
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="dropdown" ref={ref}>
      {trigger(open, () => setOpen((v) => !v))}
      {open && (
        <div
          className={`dropdown-menu align-${align}`}
          style={width ? { width } : undefined}
          onClick={closeOnSelect ? () => setOpen(false) : undefined}
        >
          {children}
        </div>
      )}
    </div>
  )
}

export function MenuItem({
  icon,
  children,
  onClick,
  danger,
  shortcut,
  active,
}: {
  icon?: IconName
  children: ReactNode
  onClick?: () => void
  danger?: boolean
  shortcut?: string
  active?: boolean
}) {
  return (
    <button
      type="button"
      className={`menu-item ${danger ? 'danger' : ''} ${active ? 'active' : ''}`}
      onClick={onClick}
    >
      {icon && <Icon name={icon} size={16} />}
      <span className="menu-label">{children}</span>
      {shortcut && <span className="menu-shortcut">{shortcut}</span>}
    </button>
  )
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
  className = '',
}: {
  title?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
  className?: string
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onPointerDown={onClose}>
      <div
        className={`modal ${wide ? 'wide' : ''} ${className}`}
        role="dialog"
        aria-modal="true"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="modal-head">
            <h2>{title}</h2>
            <IconButton icon="close" label="Close" onClick={onClose} />
          </div>
        )}
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function ToastHost({
  toasts,
}: {
  toasts: { id: string; message: string }[]
}) {
  return (
    <div className="toast-host">
      {toasts.map((toast) => (
        <div className="toast" key={toast.id}>
          {toast.message}
        </div>
      ))}
    </div>
  )
}

export function NumField({
  label,
  value,
  onChange,
  min = -99999,
  max = 99999,
  step = 1,
  suffix,
  disabled,
}: {
  label?: string
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
  disabled?: boolean
}) {
  const round = (v: number) => Math.round(v * 10) / 10
  const [text, setText] = useState(String(round(value)))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setText(String(round(value)))
  }, [value, focused])

  const commit = () => {
    const n = parseFloat(text)
    if (Number.isFinite(n)) {
      const clamped = Math.min(max, Math.max(min, n))
      onChange(Math.round(clamped * 10) / 10)
      setText(String(Math.round(clamped * 10) / 10))
    } else {
      setText(String(round(value)))
    }
  }

  return (
    <label className={`num-field ${disabled ? 'disabled' : ''}`}>
      {label && <span className="num-label">{label}</span>}
      <input
        type="text"
        inputMode="decimal"
        value={text}
        disabled={disabled}
        onFocus={(e) => {
          setFocused(true)
          e.currentTarget.select()
        }}
        onBlur={() => {
          setFocused(false)
          commit()
        }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur()
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault()
            const dir = e.key === 'ArrowUp' ? 1 : -1
            const delta = (e.shiftKey ? step * 10 : step) * dir
            const next = Math.min(max, Math.max(min, (parseFloat(text) || 0) + delta))
            setText(String(Math.round(next * 10) / 10))
            onChange(Math.round(next * 10) / 10)
          }
        }}
      />
      {suffix && <span className="num-suffix">{suffix}</span>}
    </label>
  )
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <label className="color-field">
      <span className="color-swatch" style={{ background: value }}>
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
        />
      </span>
      <span className="color-name">{label}</span>
      <span className="color-hex">{value.toUpperCase()}</span>
    </label>
  )
}

export function SliderField({
  label,
  value,
  min,
  max,
  onChange,
  format,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
  format?: (v: number) => string
}) {
  return (
    <div className="slider-field">
      <div className="slider-head">
        <span>{label}</span>
        <span className="slider-value">{format ? format(value) : value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={`segmented ${className}`}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`segment ${value === opt.value ? 'active' : ''}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

export function SectionTitle({
  children,
  style,
}: {
  children: ReactNode
  style?: CSSProperties
}) {
  return (
    <div className="section-title" style={style}>
      {children}
    </div>
  )
}
