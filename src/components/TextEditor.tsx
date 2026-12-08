import { useEffect, useRef } from 'react'
import type { TextElement } from '../types'
import { FONT_FAMILY } from '../lib/elements'

export function TextEditor({
  el,
  onFinish,
}: {
  el: TextElement
  onFinish: (save: boolean, text: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const done = useRef(false)

  const finish = (save: boolean) => {
    if (done.current) return
    done.current = true
    onFinish(save, ref.current?.innerText ?? el.text)
  }

  useEffect(() => {
    const node = ref.current
    if (!node) return
    node.focus()
    const selection = window.getSelection()
    if (selection) {
      const range = document.createRange()
      range.selectNodeContents(node)
      range.collapse(false)
      selection.removeAllRanges()
      selection.addRange(range)
    }
  }, [])

  return (
    <div
      ref={ref}
      data-editing="true"
      className="text-edit"
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      style={{
        fontFamily: el.fontFamily || FONT_FAMILY,
        fontSize: el.fontSize,
        fontWeight: el.fontWeight,
        lineHeight: el.lineHeight,
        color: el.color,
        textAlign: el.align,
      }}
      onBlur={() => finish(true)}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape') {
          e.preventDefault()
          finish(false)
        }
      }}
    >
      {el.text}
    </div>
  )
}
