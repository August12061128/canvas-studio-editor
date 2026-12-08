import type { CSSProperties, ReactNode } from 'react'

export type IconName =
  | 'undo'
  | 'redo'
  | 'rect'
  | 'ellipse'
  | 'text'
  | 'image'
  | 'layers'
  | 'align'
  | 'ideas'
  | 'plus'
  | 'more'
  | 'globe'
  | 'download'
  | 'upload'
  | 'help'
  | 'close'
  | 'eye'
  | 'eyeOff'
  | 'lock'
  | 'unlock'
  | 'trash'
  | 'copy'
  | 'duplicate'
  | 'forward'
  | 'backward'
  | 'front'
  | 'back'
  | 'check'
  | 'heart'
  | 'heartFilled'
  | 'search'
  | 'chevronDown'
  | 'chevronLeft'
  | 'chevronRight'
  | 'fit'
  | 'zoomIn'
  | 'zoomOut'
  | 'sliders'
  | 'pencil'
  | 'external'
  | 'rotate'
  | 'grid'
  | 'sparkle'
  | 'alignLeft'
  | 'alignCenterH'
  | 'alignRight'
  | 'alignTop'
  | 'alignCenterV'
  | 'alignBottom'
  | 'distributeH'
  | 'distributeV'
  | 'folder'
  | 'minus'
  | 'wand'
  | 'paperclip'
  | 'send'
  | 'refresh'

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

const p = (d: string, key?: string) => <path key={key} d={d} {...stroke} />

const icons: Record<IconName, ReactNode> = {
  undo: (
    <>
      {p('M9.5 14.5 4.5 9.5l5-5')}
      {p('M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3.5')}
    </>
  ),
  redo: (
    <>
      {p('M14.5 14.5l5-5-5-5')}
      {p('M19.5 9.5H10a5.5 5.5 0 0 0 0 11h3.5')}
    </>
  ),
  rect: <rect x="3.5" y="5" width="17" height="14" rx="2.5" {...stroke} />,
  ellipse: <circle cx="12" cy="12" r="8" {...stroke} />,
  text: (
    <>
      {p('M5 6h14')}
      {p('M12 6v13')}
      {p('M9 19h6')}
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" {...stroke} />
      <circle cx="8.5" cy="9.5" r="1.5" {...stroke} />
      {p('M4.5 17l4.8-4.8a1.5 1.5 0 0 1 2.1 0l3 3')}
      {p('M14 14.5l1.9-1.9a1.5 1.5 0 0 1 2.1 0l2.5 2.5')}
    </>
  ),
  layers: (
    <>
      {p('M12 3.5l8.5 4.5-8.5 4.5L3.5 8z')}
      {p('M3.5 12l8.5 4.5 8.5-4.5')}
      {p('M3.5 16l8.5 4.5 8.5-4.5')}
    </>
  ),
  align: (
    <>
      {p('M4 4v16')}
      <rect x="7" y="6" width="9" height="4" rx="1" {...stroke} />
      <rect x="7" y="14" width="13" height="4" rx="1" {...stroke} />
    </>
  ),
  ideas: (
    <>
      {p('M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9z')}
      {p('M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z')}
    </>
  ),
  plus: p('M12 5v14M5 12h14'),
  minus: p('M5 12h14'),
  more: (
    <>
      <circle cx="6" cy="12" r="1.4" fill="currentColor" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
      <circle cx="18" cy="12" r="1.4" fill="currentColor" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" {...stroke} />
      {p('M3.5 12h17')}
      {p('M12 3.5c2.2 2.4 3.4 5.3 3.4 8.5s-1.2 6.1-3.4 8.5c-2.2-2.4-3.4-5.3-3.4-8.5S9.8 5.9 12 3.5z')}
    </>
  ),
  download: (
    <>
      {p('M12 4v10')}
      {p('M8 10.5l4 4 4-4')}
      {p('M4.5 16.5v2a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-2')}
    </>
  ),
  upload: (
    <>
      {p('M12 15V5')}
      {p('M8 8.5l4-4 4 4')}
      {p('M4.5 16.5v2a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-2')}
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="8.5" {...stroke} />
      {p('M9.6 9.3a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.8-.9 1.4v.4')}
      <circle cx="12" cy="16.6" r="1" fill="currentColor" />
    </>
  ),
  close: p('M6 6l12 12M18 6L6 18'),
  eye: (
    <>
      {p('M2.8 12S6.2 6.5 12 6.5 21.2 12 21.2 12 17.8 17.5 12 17.5 2.8 12 2.8 12z')}
      <circle cx="12" cy="12" r="2.6" {...stroke} />
    </>
  ),
  eyeOff: (
    <>
      {p('M4 4l16 16')}
      {p('M9.9 5.2A9.6 9.6 0 0 1 12 5c5.8 0 9.2 7 9.2 7a15.4 15.4 0 0 1-3 3.8')}
      {p('M6.2 7.2A15.6 15.6 0 0 0 2.8 12S6.2 19 12 19a9.5 9.5 0 0 0 3.4-.6')}
    </>
  ),
  lock: (
    <>
      <rect x="4.8" y="10.5" width="14.4" height="9.5" rx="2" {...stroke} />
      {p('M8 10.5V8a4 4 0 0 1 8 0v2.5')}
    </>
  ),
  unlock: (
    <>
      <rect x="4.8" y="10.5" width="14.4" height="9.5" rx="2" {...stroke} />
      {p('M8 10.5V8a4 4 0 0 1 7.6-1.8')}
    </>
  ),
  trash: (
    <>
      {p('M4.5 7h15')}
      {p('M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2')}
      {p('M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12')}
      {p('M10 11v6M14 11v6')}
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" {...stroke} />
      {p('M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5')}
    </>
  ),
  duplicate: (
    <>
      <rect x="4.5" y="4.5" width="11" height="11" rx="2" {...stroke} />
      {p('M9.5 19.5H18a1.5 1.5 0 0 0 1.5-1.5v-8.5')}
      {p('M12 10h4M14 8v4')}
    </>
  ),
  forward: p('M12 4v16M7 9l5-5 5 5'),
  backward: p('M12 4v16M7 15l5 5 5-5'),
  front: (
    <>
      {p('M12 3.5l4 4H8z')}
      {p('M12 20.5l4-4H8z')}
      {p('M12 8v8')}
    </>
  ),
  back: (
    <>
      {p('M12 3.5l4 4H8z')}
      {p('M12 20.5l4-4H8z')}
      {p('M12 8v8')}
    </>
  ),
  check: p('M5 12.5l4.2 4L19 7'),
  heart: p('M12 20s-7.2-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-1.8 4.6-9 9-9 9z'),
  heartFilled: (
    <path
      d="M12 20s-7.2-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-1.8 4.6-9 9-9 9z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1"
    />
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" {...stroke} />
      {p('M16 16l4.5 4.5')}
    </>
  ),
  chevronDown: p('M6 9.5l6 6 6-6'),
  chevronLeft: p('M14.5 6l-6 6 6 6'),
  chevronRight: p('M9.5 6l6 6-6 6'),
  fit: (
    <>
      {p('M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9')}
      {p('M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9')}
      {p('M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15')}
      {p('M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15')}
    </>
  ),
  zoomIn: (
    <>
      <circle cx="11" cy="11" r="6.5" {...stroke} />
      {p('M16 16l4.5 4.5')}
      {p('M11 8.5v5M8.5 11h5')}
    </>
  ),
  zoomOut: (
    <>
      <circle cx="11" cy="11" r="6.5" {...stroke} />
      {p('M16 16l4.5 4.5')}
      {p('M8.5 11h5')}
    </>
  ),
  sliders: (
    <>
      {p('M5 7h14M5 12h14M5 17h14')}
      <circle cx="9" cy="7" r="2" {...stroke} fill="var(--panel, #fff)" />
      <circle cx="15" cy="12" r="2" {...stroke} fill="var(--panel, #fff)" />
      <circle cx="10" cy="17" r="2" {...stroke} fill="var(--panel, #fff)" />
    </>
  ),
  pencil: (
    <>
      {p('M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z')}
      {p('M13.5 7.5l3 3')}
    </>
  ),
  external: (
    <>
      {p('M14 4h6v6')}
      {p('M20 4L11 13')}
      {p('M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10')}
    </>
  ),
  rotate: (
    <>
      {p('M19.5 12a7.5 7.5 0 1 1-2.2-5.3')}
      {p('M19.8 4.5v4.2h-4.2')}
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" {...stroke} />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" {...stroke} />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" {...stroke} />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" {...stroke} />
    </>
  ),
  sparkle: p('M12 3.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5L4.5 11l5.5-2z'),
  alignLeft: (
    <>
      {p('M4 4v16')}
      <rect x="7.5" y="6.5" width="11" height="3.5" rx="1" {...stroke} />
      <rect x="7.5" y="14" width="7" height="3.5" rx="1" {...stroke} />
    </>
  ),
  alignCenterH: (
    <>
      {p('M12 3v18')}
      <rect x="4" y="6.5" width="16" height="3.5" rx="1" {...stroke} />
      <rect x="7" y="14" width="10" height="3.5" rx="1" {...stroke} />
    </>
  ),
  alignRight: (
    <>
      {p('M20 4v16')}
      <rect x="5.5" y="6.5" width="11" height="3.5" rx="1" {...stroke} />
      <rect x="9.5" y="14" width="7" height="3.5" rx="1" {...stroke} />
    </>
  ),
  alignTop: (
    <>
      {p('M4 4h16')}
      <rect x="6.5" y="7.5" width="3.5" height="11" rx="1" {...stroke} />
      <rect x="14" y="7.5" width="3.5" height="7" rx="1" {...stroke} />
    </>
  ),
  alignCenterV: (
    <>
      {p('M3 12h18')}
      <rect x="6.5" y="4" width="3.5" height="16" rx="1" {...stroke} />
      <rect x="14" y="7" width="3.5" height="10" rx="1" {...stroke} />
    </>
  ),
  alignBottom: (
    <>
      {p('M4 20h16')}
      <rect x="6.5" y="5.5" width="3.5" height="11" rx="1" {...stroke} />
      <rect x="14" y="9.5" width="3.5" height="7" rx="1" {...stroke} />
    </>
  ),
  distributeH: (
    <>
      {p('M4 4v16M20 4v16')}
      <rect x="8" y="7" width="3" height="10" rx="1" {...stroke} />
      <rect x="14.5" y="7" width="2.5" height="10" rx="1" {...stroke} />
    </>
  ),
  distributeV: (
    <>
      {p('M3 12h18')}
      <rect x="7" y="4" width="10" height="3" rx="1" {...stroke} />
      <rect x="7" y="16" width="10" height="3" rx="1" {...stroke} />
    </>
  ),
  folder: <path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h3.6l2 2h7.4a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2z" {...stroke} />,
  wand: (
    <>
      {p('M4 20l8.5-8.5')}
      {p('M14.5 4.2l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z')}
      {p('M19 12.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z')}
    </>
  ),
  paperclip: p('M8.2 12.8l6.4-6.4a3.2 3.2 0 1 1 4.5 4.5l-7.7 7.7a5 5 0 0 1-7-7l7.2-7.2'),
  send: (
    <>
      {p('M4 11.5L20 4l-4.2 16-4.6-6.3z')}
      {p('M11.2 13.7L20 4')}
    </>
  ),
  refresh: (
    <>
      {p('M19.5 12a7.5 7.5 0 1 1-2.2-5.3')}
      {p('M19.8 4.5v4.2h-4.2')}
    </>
  ),
}

export function Icon({
  name,
  size = 18,
  style,
  className,
}: {
  name: IconName
  size?: number
  style?: CSSProperties
  className?: string
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={{ display: 'block', flex: 'none', ...style }}
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  )
}
