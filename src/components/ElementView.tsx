import { memo, type CSSProperties, type ReactNode } from 'react'
import type { Element } from '../types'
import { FONT_FAMILY } from '../lib/elements'
import { TextEditor } from './TextEditor'

export const ElementView = memo(function ElementView({
  el,
  editing,
  onFinishEdit,
}: {
  el: Element
  editing: boolean
  onFinishEdit: (save: boolean, text: string) => void
}) {
  if (el.hidden) return null

  const wrap: CSSProperties = {
    transform: `translate(${el.x}px, ${el.y}px) rotate(${el.rotation}deg)`,
    width: el.w,
    height: el.h,
    opacity: el.opacity,
    cursor: el.locked ? 'default' : 'move',
  }

  let content: ReactNode = null
  if (el.type === 'rect') {
    content = (
      <div
        className="shape-rect"
        style={{
          borderRadius: el.radius,
          background: el.fill,
          border: el.strokeWidth > 0 ? `${el.strokeWidth}px solid ${el.stroke}` : undefined,
        }}
      />
    )
  } else if (el.type === 'ellipse') {
    content = (
      <div
        className="shape-ellipse"
        style={{
          background: el.fill,
          border: el.strokeWidth > 0 ? `${el.strokeWidth}px solid ${el.stroke}` : undefined,
        }}
      />
    )
  } else if (el.type === 'image') {
    content = (
      <img
        className="shape-image"
        src={el.src}
        alt=""
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        style={{ borderRadius: el.radius }}
      />
    )
  } else if (el.type === 'text') {
    content = editing ? (
      <TextEditor el={el} onFinish={onFinishEdit} />
    ) : (
      <div
        className="text-content"
        style={{
          fontFamily: el.fontFamily || FONT_FAMILY,
          fontSize: el.fontSize,
          fontWeight: el.fontWeight,
          lineHeight: el.lineHeight,
          color: el.color,
          textAlign: el.align,
        }}
      >
        {el.text}
      </div>
    )
  }

  return (
    <div
      className={`element ${el.locked ? 'locked' : ''} ${editing ? 'editing' : ''}`}
      data-element-id={el.id}
      style={wrap}
    >
      {content}
    </div>
  )
})
