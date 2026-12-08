import { applyGeneratedDesign, getState, useStore } from '../store'
type ScreenDesign = import('../types').AiDesign
type Board = ScreenDesign['artboard']
export const pageByBoard = new WeakMap<Board, string>()
export const drafts = new WeakMap<ScreenDesign, Pick<ScreenDesign, 'elements' | 'artboard'>>()

export function useSuite() {
  const messages = useStore(s => s.ai.messages)
  const doc = useStore(s => s.doc)
  const suites = messages.flatMap(m => m.suite?.length ? [m.suite] : []).reverse()
  if (!suites.length) return { suite: [], index: -1 }
  const known = pageByBoard.get(doc.artboard)
  const match = (page: ScreenDesign) => {
    if (known) return page.id === known
    if (page.elements.length !== doc.elements.length || page.artboard.w !== doc.artboard.w ||
        page.artboard.h !== doc.artboard.h) return false
    return page.elements.every((el, i) => {
      const current = doc.elements[i]
      return JSON.stringify({ ...el, id: current.id }) === JSON.stringify(current)
    })
  }
  const suite = suites.find(group => group.some(match)) ?? suites[0]
  const index = suite.findIndex(match)
  if (index >= 0 && !known) pageByBoard.set(doc.artboard, suite[index].id)
  return { suite, index }
}

export function usePageSwitch() {
  const { suite, index } = useSuite()
  return (page: ScreenDesign) => {
    if (!page || page === suite[index]) return
    if (index >= 0) drafts.set(suite[index], getState().doc)
    const source = drafts.get(page) ?? page
    applyGeneratedDesign(source.elements, source.artboard, 'replace')
    pageByBoard.set(getState().doc.artboard, page.id)
  }
}
