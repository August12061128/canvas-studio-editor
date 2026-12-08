import type { Element, Viewport } from '../types'
import {
  CORNER_HANDLES,
  ALL_HANDLES,
  elementAABB,
  elementCorners,
  handlePoints,
  selectionAABB,
  type Handle,
  type Point,
} from '../lib/geometry'
import { Icon } from './Icons'

export function SelectionOverlay({
  selected,
  viewport,
}: {
  selected: Element[]
  viewport: Viewport
}) {
  const shown = selected.filter((e) => !e.hidden)
  if (!shown.length) return null

  const { scale, tx, ty } = viewport
  const toScreen = (p: Point) => ({ x: p.x * scale + tx, y: p.y * scale + ty })
  const single = shown.length === 1
  const el = shown[0]
  const box = single ? elementAABB(el) : selectionAABB(shown)!
  const locked = shown.some((e) => e.locked)

  const handleList: Handle[] = single
    ? el.type === 'text'
      ? CORNER_HANDLES
      : ALL_HANDLES
    : CORNER_HANDLES

  const hp: Record<string, Point> = single
    ? { ...handlePoints(el) }
    : {
        nw: { x: box.x, y: box.y },
        ne: { x: box.x + box.w, y: box.y },
        se: { x: box.x + box.w, y: box.y + box.h },
        sw: { x: box.x, y: box.y + box.h },
      }

  const topMid: Point = single
    ? { x: (hp.nw.x + hp.ne.x) / 2, y: (hp.nw.y + hp.ne.y) / 2 }
    : { x: box.x + box.w / 2, y: box.y }
  const rad = single ? (el.rotation * Math.PI) / 180 : 0
  const up = { x: Math.sin(rad), y: -Math.cos(rad) }
  const rotateWorld = {
    x: topMid.x + (up.x * 36) / scale,
    y: topMid.y + (up.y * 36) / scale,
  }
  const rotateScreen = toScreen(rotateWorld)
  const topScreen = toScreen(topMid)

  const cursorFor = (h: Handle) => {
    switch (h) {
      case 'n':
      case 's':
        return 'ns-resize'
      case 'e':
      case 'w':
        return 'ew-resize'
      case 'nw':
      case 'se':
        return 'nwse-resize'
      default:
        return 'nesw-resize'
    }
  }

  return (
    <div className="selection-overlay">
      <svg className="sel-svg" width="100%" height="100%">
        {!single &&
          shown.map((item) => (
            <polygon
              key={item.id}
              points={elementCorners(item)
                .map((p) => {
                  const s = toScreen(p)
                  return `${s.x},${s.y}`
                })
                .join(' ')}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="1"
              opacity="0.45"
            />
          ))}

        {single ? (
          <polygon
            points={elementCorners(el)
              .map((p) => {
                const s = toScreen(p)
                return `${s.x},${s.y}`
              })
              .join(' ')}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="1.5"
          />
        ) : (
          <rect
            x={box.x * scale + tx}
            y={box.y * scale + ty}
            width={box.w * scale}
            height={box.h * scale}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
        )}

        {!locked && (
          <line
            x1={topScreen.x}
            y1={topScreen.y}
            x2={rotateScreen.x}
            y2={rotateScreen.y}
            stroke="var(--accent)"
            strokeWidth="1"
          />
        )}
      </svg>

      {!locked &&
        handleList.map((h) => {
          const s = toScreen(hp[h])
          return (
            <div
              key={h}
              className="sel-handle"
              data-handle={h}
              style={{ left: s.x, top: s.y, cursor: cursorFor(h) }}
            >
              <span />
            </div>
          )
        })}

      {!locked && (
        <div
          className="sel-rotate"
          data-handle="rotate"
          style={{ left: rotateScreen.x, top: rotateScreen.y }}
          title="Rotate"
        >
          <Icon name="rotate" size={12} />
        </div>
      )}

      {!single && (
        <div
          className="sel-badge"
          style={{
            left: box.x * scale + tx,
            top: box.y * scale + ty - 26,
          }}
        >
          {shown.length}
        </div>
      )}
    </div>
  )
}
