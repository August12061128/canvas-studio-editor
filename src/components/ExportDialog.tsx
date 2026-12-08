import { elementsToSvg } from '../lib/svg'
import { useEffect, useRef, useState } from 'react'
import { useStore, showToastKey } from '../store'
import { drafts, useSuite } from '../lib/suite'
import { downloadBlob, exportJson, exportPng, exportPngBlob, safeFilename } from '../lib/export'

function svgBlob(page: Pick<import('../types').Doc, 'elements' | 'artboard'>) {
  return new Blob([elementsToSvg(page.elements, page.artboard.w, page.artboard.h)], { type: 'image/svg+xml;charset=utf-8' })
}

type Format = 'svg' | 'svgzip' | 'png' | 'json' | 'zip'
export function openExport(format: Format) {
  window.dispatchEvent(new CustomEvent('studio-export', { detail: format }))
}

export function ExportDialog() {
  const doc = useStore(s => s.doc)
  const zh = useStore(s => s.locale === 'zh-CN')
  const { suite, index } = useSuite()
  const ref = useRef<HTMLDialogElement>(null)
  const [format, setFormat] = useState<Format>('png')
  const [name, setName] = useState('')
  const [progress, setProgress] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const open = (event: Event) => {
      const type = (event as CustomEvent<Format>).detail
      setFormat(type)
      setName(doc.name || (type.endsWith('zip') && suite[0]?.intent?.blueprint?.appName) || '')
      setFailed(false)
      ref.current?.showModal()
      requestAnimationFrame(() => ref.current?.querySelector('input')?.select())
    }
    window.addEventListener('studio-export', open)
    return () => window.removeEventListener('studio-export', open)
  }, [doc.name, suite])
  const base = safeFilename(name.replace(/\.(zip|png|svg|json)$/i, ''), '')
  const batch = format.endsWith('zip')
  const vector = format.startsWith('svg')
  const files = suite.map((page,i) => String(i+1).padStart(2,'0')+'-'+safeFilename(page.intent?.blueprint?.screen || page.name).slice(0,50)+(vector ? '.svg' : '.png'))
  async function save() {
    if (!base || progress) return
    setFailed(false)
    setProgress(zh ? '正在导出…' : 'Exporting…')
    try {
      const current = { ...doc, name: base }
      if (format === 'png') await exportPng(current)
      else if (format === 'svg') downloadBlob(svgBlob(current), base+'.svg')
      else if (format === 'json') exportJson(current)
      else {
        const { zipSync } = await import('fflate')
        const entries: Record<string,Uint8Array> = {}
        for (const [i,page] of suite.entries()) {
          setProgress((i+1)+' / '+suite.length)
          const source = i === index ? doc : drafts.get(page) ?? page
          const blob = vector ? svgBlob(source) : await exportPngBlob({ ...current, artboard: source.artboard, elements: source.elements })
          entries[files[i]] = new Uint8Array(await blob.arrayBuffer())
        }
        downloadBlob(new Blob([new Uint8Array(zipSync(entries,{level:0}))],{type:'application/zip'}), base+'.zip')
      }
      ref.current?.close()
      showToastKey('toast.exported')
    } catch { setFailed(true) }
    finally { setProgress('') }
  }
  return <dialog ref={ref} className="export-dialog" aria-labelledby="export-heading"
    onKeyDown={e=>e.stopPropagation()} onCancel={e=>{if(progress)e.preventDefault()}}>
    <form onSubmit={e=>{e.preventDefault();void save()}}>
      <h3 id="export-heading">{batch ? (zh?'导出整套设计':'Export all screens')+(vector?' SVG':' PNG')+' · '+files.length : (zh?'导出 ':'Export ')+format.toUpperCase()}</h3>
      <label>{zh?'文件名':'File name'}
        <span><input required disabled={!!progress} maxLength={64} value={name} onChange={e=>setName(e.target.value)} />.{batch ? 'zip' : format}</span>
      </label>
      {batch && <ul>{files.map(file=><li key={file}>{file}</li>)}</ul>}
      {failed && <p role="alert">{zh?'导出失败，请重试':'Export failed. Try again.'}</p>}
      <footer><button className="ghost-btn" type="button" disabled={!!progress} onClick={()=>ref.current?.close()}>{zh?'取消':'Cancel'}</button>
      <button className="primary-btn" disabled={!base || !!progress || (batch&&!suite.length)}>{progress || (zh?'下载':'Download')}</button></footer>
    </form>
  </dialog>
}
