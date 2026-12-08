import type { AiAttachment, AiDesign, AiMessage, StyleSkill } from '../types'
import {
  applyGeneratedDesign,
  closeSheet,
  getState,
  patchAi,
  setModal,
  showToast,
  showToastKey,
} from '../store'
import { t, type DictKey } from '../i18n/dict'
import { uid } from '../lib/elements'
import { suitePages, generateDesign, generateFromPlan } from './generator'
import { AiApiError, fetchAiStatus, requestAiDesign } from './api'
import { processAiFiles, type FileError } from './analyze'

let runSeq = 0
let activeAbort: AbortController | null = null
let apiFailureShown = false

const locale = () => getState().locale
const isMobile = () =>
  typeof window !== 'undefined' && window.matchMedia('(max-width: 899px)').matches

function replaceMessage(id: string, patch: Partial<AiMessage>) {
  patchAi({
    messages: getState().ai.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)),
  })
}

function lastDesign(messages: AiMessage[]): AiDesign | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].design) return messages[i].design ?? null
  }
  return null
}

function autoPrompt(attachments: AiAttachment[]): string {
  const lang = locale()
  if (attachments.some((a) => a.kind === 'image')) return t(lang, 'ai.promptImage')
  if (attachments.some((a) => a.kind === 'text')) return t(lang, 'ai.promptText')
  if (attachments.some((a) => a.kind === 'json')) return t(lang, 'ai.promptJson')
  if (attachments.some((a) => a.kind === 'skill')) return t(lang, 'ai.skillPrompt', { title: '' })
  return ''
}

function cancelPendingRun() {
  runSeq += 1
  activeAbort?.abort()
  activeAbort = null
  const lang = locale()
  const messages = getState().ai.messages.map((m) =>
    m.pending
      ? { ...m, pending: false, text: m.text || t(lang, 'ai.interrupted') }
      : m,
  )
  patchAi({ messages, generating: false, runId: runSeq })
}

function noteApiFailure(error: unknown) {
  if (!(error instanceof AiApiError)) return
  if (
    error.code === 'not_configured' ||
    error.code === 'network_error' ||
    error.status === 404 ||
    error.status === 0
  ) {
    patchAi({ apiConfigured: false, apiError: false })
    return
  }
  patchAi({ apiError: true })
  if (!apiFailureShown) {
    apiFailureShown = true
    showToastKey('ai.apiFailed')
  }
}

export function cancelAiGeneration() {
  if (getState().ai.generating) cancelPendingRun()
}

export async function refreshAiStatus() {
  try {
    const status = await fetchAiStatus()
    patchAi({
      apiConfigured: status.configured,
      apiError: false,
      apiProvider: status.provider,
      model: status.model,
    })
  } catch {
    patchAi({ apiConfigured: false, apiError: false })
  }
}

export function openAi() {
  closeSheet()
  setModal(null)
  patchAi({ open: true })
  void refreshAiStatus()
}

export function closeAi() {
  patchAi({ open: false })
}

export function toggleAi() {
  const next = !getState().ai.open
  if (next) {
    closeSheet()
    setModal(null)
    void refreshAiStatus()
  }
  patchAi({ open: next })
}

export function setAiInput(value: string) {
  patchAi({ input: value })
}

export function removeAiAttachment(id: string) {
  patchAi({ attachments: getState().ai.attachments.filter((a) => a.id !== id) })
}

export interface SendAiOptions {
  text?: string
  generatePrompt?: string
  attachments?: AiAttachment[]
  skill?: StyleSkill
  previous?: AiDesign | null
}

interface GenerationContext {
  locale: ReturnType<typeof locale>
  prompt: string
  remotePrompt: string
  attachments: AiAttachment[]
  skill?: StyleSkill
  previous?: AiDesign | null
  autoPrompt: boolean
}

async function runGeneration(token: number, pendingId: string, ctx: GenerationContext) {
  const startedAt = Date.now()
  const hasJson = ctx.attachments.some((a) => a.kind === 'json')
  const mayUseApi = getState().ai.apiConfigured !== false
  let remote = null as Awaited<ReturnType<typeof requestAiDesign>> | null

  if (!hasJson && mayUseApi) {
    const controller = new AbortController()
    activeAbort = controller
    let timedOut = false
    const timer = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, 195_000)
    try {
      remote = await requestAiDesign(
        {
          prompt: ctx.remotePrompt,
          locale: ctx.locale,
          attachments: ctx.attachments,
          skill: ctx.skill,
          previous: ctx.previous,
          autoPrompt: ctx.autoPrompt,
        },
        controller.signal,
      )
    } catch (error) {
      if (token !== getState().ai.runId) return
      if (controller.signal.aborted && !timedOut) return
      if (timedOut) {
        patchAi({ apiError: true })
        if (!apiFailureShown) {
          apiFailureShown = true
          showToastKey('ai.apiFailed')
        }
      } else {
        noteApiFailure(error)
      }
      remote = null
    } finally {
      window.clearTimeout(timer)
      if (activeAbort === controller) activeAbort = null
    }
  }

  if (token !== getState().ai.runId) return

  let result: ReturnType<typeof generateDesign> | null = null
  let provider: 'claude' | 'kimi' | 'local' = 'local'

  if (remote) {
    try {
      result = generateFromPlan(remote.plan, {
        prompt: ctx.prompt,
        locale: ctx.locale,
        attachments: ctx.attachments,
        skill: ctx.skill,
        previous: ctx.previous,
        autoPrompt: ctx.autoPrompt,
      })
      provider = remote.provider
      apiFailureShown = false
      patchAi({
        apiConfigured: true,
        apiError: false,
        apiProvider: remote.provider,
        model: remote.model,
      })
    } catch {
      remote = null
      result = null
    }
  }

  if (!result) {
    const remaining = Math.max(0, 620 - (Date.now() - startedAt))
    if (remaining > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, remaining))
    }
    if (token !== getState().ai.runId) return
    try {
      result = generateDesign({
        prompt: ctx.prompt,
        locale: ctx.locale,
        attachments: ctx.attachments,
        skill: ctx.skill,
        previous: ctx.previous,
        autoPrompt: ctx.autoPrompt,
      })
    } catch {
      if (token !== getState().ai.runId) return
      replaceMessage(pendingId, {
        text: t(ctx.locale, 'ai.error'),
        pending: false,
        error: true,
        provider: 'local',
      })
      patchAi({ generating: false })
      return
    }
  }

  if (token !== getState().ai.runId) return
  const root = result.design.intent?.blueprint
  const zh = ctx.locale === 'zh-CN'
  const pages = suitePages(result.design, remote?.plan.screens ?? [], ctx.locale)
  if (root && pages.length) {
    const designs = [result.design, ...pages]
    const overview = [remote?.plan.analysis || result.reply,
      designs.map(d => d.intent?.blueprint?.screen).join(' → ')].join('\n\n')
    const replies = designs.map((design, index): AiMessage => ({
      id: index ? uid() : pendingId, role: 'assistant', at: Date.now(), provider,
      text: (index ? '' : overview + '\n\n') + (index + 1) + ' / ' + designs.length + ' · ' + design.intent?.blueprint?.screen,
      suite: index ? undefined : designs,
      design, skill: index ? undefined : result.skill ?? ctx.skill,
    }))
    patchAi({ generating: false, messages: getState().ai.messages.flatMap(m =>
      m.id === pendingId ? replies : [m]).slice(-40) })
    return
  }
  const incomplete = root && !ctx.previous && !/单页|只做一|single screen/i.test(ctx.prompt)
  replaceMessage(pendingId, {
    text: incomplete ? (zh ? '本次仅生成单页预览，未获得完整的多页方案。' : 'Only a single preview was available.') + result.reply : result.reply,
    design: result.design,
    skill: result.skill ?? ctx.skill,
    suggestions: result.suggestions,
    pending: false,
    provider,
  })
  patchAi({ generating: false })
}

export function sendAi(options: SendAiOptions = {}) {
  const ai = getState().ai
  if (ai.processing) return
  const rawText = (options.text ?? ai.input).trim()
  const attachments = options.attachments ?? ai.attachments
  const skill = options.skill ?? attachments.find((a) => a.kind === 'skill')?.skill
  if (!rawText && attachments.some(a => a.kind === 'image')) return
  const lang = locale()
  const fallback = autoPrompt(attachments)
  const text = rawText || fallback
  if (!text && !attachments.length) return
  const usedAutoPrompt =
    !rawText && !!fallback && options.generatePrompt === undefined
  if (ai.generating) cancelPendingRun()

  const hasFreshAttachment = attachments.some(
    (a) => a.kind === 'image' || a.kind === 'text',
  )
  const previous =
    options.previous !== undefined
      ? options.previous
      : hasFreshAttachment || skill
        ? null
        : lastDesign(getState().ai.messages)
  const userMessage: AiMessage = {
    id: uid(),
    role: 'user',
    text,
    at: Date.now(),
    attachments: attachments.length ? attachments : undefined,
  }
  const pendingId = uid()
  const pending: AiMessage = {
    id: pendingId,
    role: 'assistant',
    text: '',
    at: Date.now(),
    pending: true,
  }
  const token = runSeq + 1
  runSeq = token
  patchAi({
    open: true,
    messages: [...getState().ai.messages, userMessage, pending].slice(-40),
    input: '',
    attachments: [],
    generating: true,
    runId: token,
  })

  const prompt = options.generatePrompt !== undefined ? options.generatePrompt : text
  const remotePrompt =
    options.generatePrompt === undefined || options.generatePrompt === ''
      ? text
      : options.generatePrompt
  void runGeneration(token, pendingId, {
    locale: lang,
    prompt,
    remotePrompt: attachments.some(a => a.kind === 'image')
      ? 'Use the reference for visual style. Prioritize the written requirements for features, screens and content. Deliver the requested design. User request: ' + remotePrompt
      : remotePrompt,
    attachments,
    skill,
    previous,
    autoPrompt: usedAutoPrompt,
  })
}

function reportFileError(error: FileError) {
  const lang = locale()
  if (error.code === 'tooMany') {
    showToastKey('ai.tooManyFiles')
  } else if (error.code === 'tooLarge') {
    showToast(t(lang, 'ai.fileTooLarge', { name: error.name, n: error.limit ?? 10 }))
  } else if (error.code === 'unsupported') {
    showToast(t(lang, 'ai.fileUnsupported', { name: error.name }))
  } else {
    showToast(t(lang, 'ai.fileFailed', { name: error.name }))
  }
}

export async function addAiFiles(files: File[]) {
  if (!files.length) return
  const ai = getState().ai
  if (ai.processing) return
  patchAi({ processing: true, open: true })
  let result
  try {
    result = await processAiFiles(files)
  } catch {
    patchAi({ processing: false })
    reportFileError({ code: 'failed', name: files[0]?.name ?? '' })
    return
  }
  patchAi({ processing: false })
  result.errors.slice(0, 2).forEach(reportFileError)
  if (!result.attachments.length) return
  const existing = getState().ai.attachments
  const remaining = Math.max(0, 3 - existing.filter(a => a.kind !== 'skill').length)
  if (result.attachments.length > remaining) reportFileError({ code: 'tooMany', name: 'files' })
  patchAi({ attachments: [...existing, ...result.attachments.slice(0, remaining)] })
}

export function useAiSkill(skill: StyleSkill) {
  const lang = locale()
  setModal(null)
  closeSheet()
  openAi()
  patchAi({ attachments: [
    ...getState().ai.attachments.filter(a => a.kind !== 'skill'),
    { id: uid(), kind: 'skill', name: skill.name[lang], skill },
  ] })
}

export function regenerateAi(messageId: string) {
  const messages = getState().ai.messages
  const index = messages.findIndex((m) => m.id === messageId)
  const message = messages[index]
  if (!message?.design) return
  if (getState().ai.generating) cancelPendingRun()
  const userMessage = [...messages.slice(0, index)].reverse().find((m) => m.role === 'user')
  const lang = locale()
  sendAi({
    text:
      lang === 'zh-CN'
        ? '换一版排布，保持同样的气质。'
        : 'Another arrangement, same mood.',
    attachments: userMessage?.attachments?.filter((a) => a.kind !== 'skill'),
    previous: message.design,
  })
}

export function applyAiDesign(messageId: string, mode: 'replace' | 'append') {
  const message = getState().ai.messages.find((m) => m.id === messageId)
  if (!message?.design) return
  applyGeneratedDesign(message.design.elements, message.design.artboard, mode)
  showToastKey(mode === 'replace' ? 'ai.applied' : 'ai.appended')
  if (isMobile()) patchAi({ open: false })
}

export async function copySkillText(skill: StyleSkill) {
  const text = skill.prompt[locale()]
  try {
    await navigator.clipboard.writeText(text)
    showToastKey('ai.skillCopied')
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      document.execCommand('copy')
      area.remove()
      showToastKey('ai.skillCopied')
    } catch {
      showToast(t(locale(), 'ai.fileFailed', { name: 'Skill' }))
    }
  }
}

export function suggestionLabel(key: string): string {
  return t(locale(), key as DictKey)
}

export function applySuite(designs: AiDesign[]) {
  const { w, h } = designs[0].artboard
  const cols = w < h ? Math.min(4, designs.length) : Math.ceil(Math.sqrt(designs.length))
  const rows = Math.ceil(designs.length / cols)
  const width = (w + 32) * cols + 32
  const height = (h + 32) * rows + 32
  const scale = Math.min(1, 4000 / width, 4000 / height)
  const elements = designs.flatMap(({ elements, intent }, i) => elements.map(el => {
    const item = { ...el, name: [intent?.blueprint?.screen, el.name || el.type].join(' / '),
      x: (32 + i % cols * (w + 32) + el.x) * scale,
      y: (32 + Math.floor(i / cols) * (h + 32) + el.y) * scale,
      w: el.w * scale, h: el.h * scale }
    if (item.type === 'text') item.fontSize *= scale
    if (item.type === 'rect') item.radius *= scale
    if ('strokeWidth' in item) item.strokeWidth *= scale
    return item
  }))
  applyGeneratedDesign(elements, { w: width * scale, h: height * scale }, 'replace')
}
