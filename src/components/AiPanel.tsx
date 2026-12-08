import { useSuite,usePageSwitch,drafts } from '../lib/suite'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type {
  AiAttachment,
  AiDesign,
  AiMessage,
  StyleSkill,
} from '../types'
import { useT } from '../i18n'
import { motifLabel } from '../lib/motifs'
import { useStore } from '../store'
import {
  addAiFiles,
  applyAiDesign,
  applySuite,
  cancelAiGeneration,
  closeAi,
  copySkillText,
  regenerateAi,
  refreshAiStatus,
  removeAiAttachment,
  sendAi,
  setAiInput,
  suggestionLabel,
  useAiSkill,
} from '../ai/controller'
import { templateCover } from '../lib/svg'
import { Icon } from './Icons'

function PaletteDots({ colors }: { colors?: string[] }) {
  if (!colors?.length) return null
  return (
    <span className="ai-palette" aria-hidden="true">
      {colors.slice(0, 5).map((color) => (
        <i key={color} style={{ background: color }} />
      ))}
    </span>
  )
}

function AttachmentView({
  attachment,
  compact = false,
  onRemove,
}: {
  attachment: AiAttachment
  compact?: boolean
  onRemove?: () => void
}) {
  const { t, locale } = useT()
  const label =
    attachment.kind === 'image'
      ? t('ai.att.image')
      : attachment.kind === 'json'
        ? t('ai.att.json')
        : attachment.kind === 'text'
          ? t('ai.att.text')
          : t('ai.att.skill')
  const thumb = attachment.thumbUrl ?? (attachment.kind === 'image' ? attachment.dataUrl : undefined)
  const meta =
    attachment.kind === 'image' && attachment.width && attachment.height
      ? `${attachment.width}×${attachment.height}`
      : attachment.kind === 'json'
        ? t('ai.designMeta', {
            w: attachment.width ?? 0,
            h: attachment.height ?? 0,
            n: attachment.elements?.length ?? 0,
          })
        : attachment.kind === 'text'
          ? (attachment.text ?? '').slice(0, 54)
          : attachment.kind === 'skill' && attachment.skill
            ? attachment.skill.prompt[locale].slice(0, 64)
            : ''
  if (compact) {
    return (
      <div className={`ai-att-chip ${attachment.kind}`}>
        {thumb ? (
          <img src={thumb} alt="" draggable={false} />
        ) : (
          <span className="ai-att-icon">
            <Icon name={attachment.kind === 'text' ? 'text' : 'sparkle'} size={14} />
          </span>
        )}
        <div className="ai-att-chip-body">
          <span className="ai-att-name">{attachment.name || label}</span>
          <span className="ai-att-kind">{label}</span>
        </div>
        {onRemove && (
          <button
            className="ai-att-remove"
            aria-label={t('ai.removeAttachment')}
            onClick={onRemove}
          >
            <Icon name="close" size={12} />
          </button>
        )}
      </div>
    )
  }
  return (
    <div className={`ai-attachment ${attachment.kind}`}>
      {thumb ? (
        <img src={thumb} alt="" draggable={false} />
      ) : (
        <span className="ai-att-icon large">
          <Icon name={attachment.kind === 'text' ? 'text' : 'sparkle'} size={18} />
        </span>
      )}
      <div className="ai-att-body">
        <div className="ai-att-top">
          <span className="ai-att-kind">{label}</span>
          {attachment.kind === 'skill' && <span className="ai-skill-badge">Skill</span>}
        </div>
        <span className="ai-att-name">{attachment.name || label}</span>
        {meta && <span className="ai-att-meta">{meta}</span>}
        <PaletteDots colors={attachment.palette} />
      </div>
    </div>
  )
}

const SkillDetails = memo(function SkillDetails({ skill }: { skill: StyleSkill }) {
  const { t, locale } = useT()
  const generated = skill.generated === true
  return (
    <details className={`ai-skill-details ${generated ? 'generated' : ''}`}>
      <summary>
        <Icon name="sparkle" size={12} />
        {generated ? t('ai.skillGenerated') : t('ai.skillDetails')} · {skill.name[locale]}
      </summary>
      {generated && (
        <div className="ai-skill-tags">
          <span className="ai-skill-source">
            {skill.local ? t('ai.skillLocal') : t('ai.skillFromImage')}
          </span>
          {skill.keywords.slice(0, 5).map((keyword) => (
            <span key={keyword} className="ai-skill-tag">
              {keyword}
            </span>
          ))}
        </div>
      )}
      {skill.summary?.[locale] && (
        <p className="ai-skill-summary">{skill.summary[locale]}</p>
      )}
      {skill.typography?.[locale] && (
        <p>
          <strong>{t('ai.skillTypography')}</strong> {skill.typography[locale]}
        </p>
      )}
      {skill.spacing?.[locale] && (
        <p>
          <strong>{t('ai.skillSpacing')}</strong> {skill.spacing[locale]}
        </p>
      )}
      {skill.motifs && skill.motifs.length > 0 && (
        <div className="ai-skill-motifs">
          <strong>{t('ai.skillMotifs')}</strong>
          {skill.motifs.map((motif) => (
            <span key={motif} className="ai-skill-tag">
              {motifLabel(motif, locale)}
            </span>
          ))}
        </div>
      )}
      <p>{skill.prompt[locale]}</p>
      <div className="ai-skill-actions">
        <button className="ghost-btn small" onClick={() => copySkillText(skill)}>
          <Icon name="copy" size={13} />
          {t('ai.copySkill')}
        </button>
        {generated && (
          <button className="ghost-btn small" onClick={() => useAiSkill(skill)}>
            <Icon name="refresh" size={13} />
            {t('ai.skillUse')}
          </button>
        )}
      </div>
    </details>
  )
})

function DesignCard({ design, messageId }: { design: AiDesign; messageId: string }) {
  const { t } = useT()
  const cover = useMemo(
    () => templateCover(design.elements, design.artboard.w, design.artboard.h),
    [design],
  )
  return (
    <div className="ai-design">
      <div className="ai-design-cover-wrap">
        <img className="ai-design-cover" src={cover} alt={design.name} draggable={false} />
      </div>
      <div className="ai-design-body">
        <div className="ai-design-head">
          <div>
            <div className="ai-design-title">{design.name || t('ai.designReady')}</div>
            <div className="ai-design-meta">
              {design.summary} · {design.artboard.w}×{design.artboard.h}
            </div>
          </div>
          <PaletteDots colors={design.palette} />
        </div>
        <div className="ai-design-actions">
          <button className="primary-btn" onClick={() => applyAiDesign(messageId, 'replace')}>
            <Icon name="check" size={15} />
            {t('ai.apply')}
          </button>
          <button className="ghost-btn" onClick={() => applyAiDesign(messageId, 'append')}>
            <Icon name="plus" size={15} />
            {t('ai.append')}
          </button>
          <button
            className="icon-btn ai-regen"
            aria-label={t('ai.regenerate')}
            title={t('ai.regenerate')}
            onClick={() => regenerateAi(messageId)}
          >
            <Icon name="refresh" size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}

function PendingIndicator() {
  const { t } = useT()
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const started = Date.now()
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])
  const label =
    elapsed >= 20
      ? t('ai.thinkingLong', { n: elapsed })
      : elapsed >= 6
        ? t('ai.thinkingSlow', { n: elapsed })
        : t('ai.thinking')
  return (
    <span className="ai-typing" aria-label={label}>
      <i />
      <i />
      <i />
      <em>{label}</em>
    </span>
  )
}

function ScreenGrid({pages}:{pages:AiDesign[]}) {
  const {locale,t}=useT()
  const {suite,index}=useSuite()
  const change=usePageSwitch()
  const [chosen,pick]=useState(0)
  const active=suite===pages && index>=0 ? index : chosen
  const messages=useStore(s=>s.ai.messages)
  const apply=(i:number)=>{pick(i);change(pages[i]);if(window.innerWidth<900)closeAi()}
  const currentDoc=useStore(s=>s.doc)
  const source=messages.find(m=>m.design?.id===pages[active].id)
  const covers=useMemo(()=>pages.map(p=>{const d=drafts.get(p)??p;return templateCover(d.elements,d.artboard.w,d.artboard.h)}),[pages,index])
  return <div className="suite-result">
    <strong>{locale==='zh-CN'?`已生成 ${pages.length} 个页面`:`${pages.length} screens ready`}</strong>
    <div className="screen-grid">{pages.map((page,i)=><button key={page.id} aria-pressed={i===active} onClick={()=>apply(i)}>
      <img src={covers[i]} alt="" /><span>{String(i+1).padStart(2,'0')} {page.intent?.blueprint?.screen||page.name}</span>
    </button>)}</div>
    <div className="result-actions"><button className="primary-btn" onClick={()=>apply(active)}>{t('ai.apply')}</button>
    {source && <><button className="ghost-btn" onClick={()=>applyAiDesign(source.id,'append')}>{t('ai.append')}</button><button className="icon-btn" title={t('ai.regenerate')} onClick={()=>regenerateAi(source.id)}><Icon name="refresh" size={15}/></button></>}</div>
    <button className="ghost-btn" onClick={()=>{
      if(index>=0) drafts.set(suite[index],currentDoc)
      applySuite(pages.map(p=>({...p,...drafts.get(p)})))
    }}>{t('ai.applySuite')}</button>
  </div>
}

function MessageView({ message, model }: { message: AiMessage; model: string }) {
  const { t } = useT()
  if (message.role === 'user') {
    return (
      <div className="ai-msg user">
        <div className="ai-bubble">
          {message.attachments && message.attachments.length > 0 && (
            <div className="ai-attachments">
              {message.attachments.map((att) => (
                <AttachmentView key={att.id} attachment={att} />
              ))}
            </div>
          )}
          {message.text && <div className="ai-text">{message.text}</div>}
        </div>
      </div>
    )
  }
  return (
    <div className={`ai-msg assistant ${message.error ? 'error' : ''}`}>
      <span className="ai-avatar">
        <Icon name="wand" size={15} />
      </span>
      <div className="ai-msg-body">
        {!message.pending && message.provider && (
          <span className={`ai-provider ${message.provider}`}>
            <Icon name={message.provider === 'claude' ? 'sparkle' : 'wand'} size={11} />
            {message.provider === 'local'
              ? t('ai.providerLocal')
              : `${message.provider === 'kimi' ? t('ai.providerKimi') : t('ai.providerClaude')}${model ? ` · ${model}` : ''}`}
          </span>
        )}
        <div className="ai-bubble">
          {message.pending ? (
            <div className="ai-pending-row">
              <PendingIndicator />
              <button className="ai-stop" onClick={cancelAiGeneration}>
                {t('ai.stop')}
              </button>
            </div>
          ) : (
            message.suite ? <details className="suite-analysis"><summary>{t('ai.title')} · {message.suite[0].intent?.blueprint?.appName}</summary><div className="ai-text">{message.text.split('\n\n').slice(0,-1).join('\n\n')}</div></details> : message.text && <div className="ai-text">{message.text}</div>
          )}
          {message.suite ? <ScreenGrid pages={message.suite}/> : message.design && <DesignCard design={message.design} messageId={message.id} />}
          {message.skill && !message.pending && <SkillDetails skill={message.skill} />}
        </div>
        {message.suggestions && message.suggestions.length > 0 && (
          <div className="ai-suggest-row">
            {message.suggestions.map((key) => (
              <button
                key={key}
                className="ai-suggest-chip"
                onClick={() => sendAi({ text: suggestionLabel(key) })}
              >
                {suggestionLabel(key)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const MemoMessageView = memo(MessageView)

export function AiPanel() {
  const { t } = useT()
  const open = useStore((s) => s.ai.open)
  const messages = useStore((s) => s.ai.messages)
  const input = useStore((s) => s.ai.input)
  const attachments = useStore((s) => s.ai.attachments)
  const generating = useStore((s) => s.ai.generating)
  const processing = useStore((s) => s.ai.processing)
  const apiConfigured = useStore((s) => s.ai.apiConfigured)
  const apiError = useStore((s) => s.ai.apiError)
  const apiProvider = useStore((s) => s.ai.apiProvider)
  const model = useStore((s) => s.ai.model)
  const fileRef = useRef<HTMLInputElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const dragDepth = useRef(0)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!open) return
    void refreshAiStatus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const node = listRef.current
    if (!node) return
    let pinned = true
    const stick = () => {
      if (pinned) node.scrollTop = node.scrollHeight
    }
    const onScroll = () => {
      pinned = node.scrollHeight - node.scrollTop - node.clientHeight < 96
    }
    node.addEventListener('scroll', onScroll, { passive: true })
    let observer: ResizeObserver | null = null
    if (innerRef.current && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(stick)
      observer.observe(innerRef.current)
    }
    requestAnimationFrame(stick)
    return () => {
      node.removeEventListener('scroll', onScroll)
      observer?.disconnect()
    }
  }, [open, messages.length, generating, processing])

  useEffect(() => {
    if (!open) return
    if (window.matchMedia('(max-width: 899px)').matches) return
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(120, el.scrollHeight)}px`
  }, [input, open])

  if (!open) return null

  const providerLabel = apiProvider === 'kimi' ? t('ai.providerKimi') : t('ai.providerClaude')
  const hasReference = attachments.some(a => a.kind === 'image')
  const canSend = !generating && !processing && (!!input.trim() || (!hasReference && attachments.some(a => a.kind !== 'skill')))

  const submit = () => {
    if (!canSend) return
    sendAi()
  }

  const suggestions: { key: string; upload?: boolean }[] = [
    { key: 'ai.suggestion.poster' },
    { key: 'ai.suggestion.landing' },
    { key: 'ai.suggestion.card' },
    { key: 'ai.suggestion.image', upload: true },
  ]

  return (
    <aside
      className={`ai-panel ${dragging ? 'dragging' : ''}`}
      aria-label={t('ai.title')}
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepth.current += 1
        setDragging(true)
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault()
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (dragDepth.current === 0) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        dragDepth.current = 0
        setDragging(false)
        const files = Array.from(e.dataTransfer.files ?? [])
        if (files.length) void addAiFiles(files)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
          e.stopPropagation()
          closeAi()
        }
      }}
    >
      <header className="ai-head">
        <span className="ai-badge">
          <Icon name="wand" size={18} />
        </span>
        <div className="ai-head-text">
          <h2>{t('ai.title')}</h2>
          <p>{t('ai.subtitle')}</p>
          <span
            className={`ai-status ${
              apiConfigured === null
                ? 'pending'
                : apiConfigured && !apiError
                  ? 'on'
                  : 'off'
            }`}
          >
            <i />
            {apiConfigured === null
              ? t('ai.statusChecking')
              : apiConfigured && apiError
                ? t('ai.statusError', { provider: providerLabel })
                : apiConfigured
                  ? t('ai.statusCloud', { provider: providerLabel, model })
                  : t('ai.statusLocal', { provider: providerLabel })}
          </span>
        </div>
        <button className="icon-btn ai-close" aria-label={t('ai.close')} onClick={closeAi}>
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="ai-messages" ref={listRef} aria-live="polite">
        <div className="ai-messages-inner" ref={innerRef}>
          {messages.length === 0 ? (
          <div className="ai-empty">
            <span className="ai-orb">
              <Icon name="wand" size={26} />
            </span>
            <h3>{t('ai.emptyTitle')}</h3>
            <p>{t('ai.emptyDesc')}</p>
            <div className="ai-suggestions">
              {suggestions.map((item) => (
                <button
                  key={item.key}
                  className="ai-suggestion"
                  onClick={() => {
                    if (item.upload) fileRef.current?.click()
                    else sendAi({ text: suggestionLabel(item.key) })
                  }}
                >
                  <Icon name={item.upload ? 'upload' : 'sparkle'} size={14} />
                  <span>{suggestionLabel(item.key)}</span>
                  <Icon name="chevronRight" size={13} />
                </button>
              ))}
            </div>
            <p className="ai-empty-hint">{t('ai.attachHint')}</p>
          </div>
        ) : (
          messages.filter(m=>!m.design || m.suite || !messages.some(parent=>parent.suite?.some(p=>p.id===m.design?.id))).map((message) => (
            <MemoMessageView key={message.id} message={message} model={model} />
          ))
        )}
        </div>
      </div>

      <div className="ai-composer">
        {attachments.length > 0 && (
          <div className="ai-compose-attachments">
            {attachments.map((att) => (
              <AttachmentView
                key={att.id}
                attachment={att}
                compact
                onRemove={() => removeAiAttachment(att.id)}
              />
            ))}
          </div>
        )}
        <div className="ai-composer-inner">
          <textarea
            ref={inputRef}
            value={input}
            rows={1}
            placeholder={t(hasReference ? 'ai.referenceHint' : 'ai.placeholder')}
            aria-label={t('ai.placeholder')}
            onChange={(e) => setAiInput(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                e.keyCode !== 229
              ) {
                e.preventDefault()
                submit()
              }
            }}
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.files ?? [])
              if (files.some((f) => f.type.startsWith('image/'))) {
                e.preventDefault()
                void addAiFiles(files)
              }
            }}
          />
          <div className="ai-composer-row">
            <button
              className="ai-attach-btn"
              aria-label={t('ai.attach')}
              title={t('ai.attach')}
              disabled={processing}
              onClick={() => fileRef.current?.click()}
            >
              {processing ? (
                <span className="ai-mini-spinner" />
              ) : (
                <Icon name="paperclip" size={17} />
              )}
            </button>
            <span className="ai-composer-hint">{t('ai.attachHint')}</span>
            <button
              className="ai-send"
              aria-label={t('ai.send')}
              disabled={!canSend}
              onClick={submit}
            >
              <Icon name="send" size={17} />
            </button>
          </div>
        </div>
        <p className={`ai-note ${apiConfigured === true ? 'cloud' : ''}`}>
          {apiConfigured === true
            ? t('ai.noteCloud', { provider: providerLabel })
            : t('ai.noteLocal', { provider: providerLabel })}
        </p>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*,.json,.txt,.md,application/json,text/plain,text/markdown"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (files.length) void addAiFiles(files)
        }}
      />

      {processing && (
        <div className="ai-processing">
          <span className="ai-mini-spinner" />
          {t('ai.analyzing')}
        </div>
      )}
      {dragging && (
        <div className="ai-drop-overlay">
          <Icon name="upload" size={22} />
          <span>{t('ai.dropHere')}</span>
        </div>
      )}
    </aside>
  )
}
