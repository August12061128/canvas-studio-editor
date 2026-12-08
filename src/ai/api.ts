import type {
  AiAttachment,
  AiDesign,
  AiDesignPlan,
  AiRemoteResult,
  Locale,
  StyleSkill,
} from '../types'

export interface AiApiStatus {
  configured: boolean
  model: string
  provider: 'claude' | 'kimi'
}

export class AiApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message?: string) {
    super(message || code)
    this.name = 'AiApiError'
    this.status = status
    this.code = code
  }
}

interface RequestInput {
  prompt: string
  locale: Locale
  attachments?: AiAttachment[]
  skill?: StyleSkill
  previous?: AiDesign | null
  autoPrompt?: boolean
}

function compactAttachments(attachments: AiAttachment[]) {
  return attachments
    .map((attachment) => {
      if (attachment.kind === 'image' && attachment.dataUrl) {
        return {
          kind: 'image',
          name: attachment.name,
          dataUrl: attachment.dataUrl,
          width: attachment.width,
          height: attachment.height,
          palette: attachment.palette,
        }
      }
      if (attachment.kind === 'text' && attachment.text) {
        return { kind: 'text', name: attachment.name, text: attachment.text.slice(0, 4000) }
      }
      if (attachment.kind === 'skill' && attachment.skill) {
        return { kind: 'skill', name: attachment.name, skill: attachment.skill }
      }
      if (attachment.kind === 'json') {
        return { kind: 'json', name: attachment.name }
      }
      return null
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
}

export async function fetchAiStatus(): Promise<AiApiStatus> {
  const response = await fetch('/api/ai-status', {
    headers: { accept: 'application/json' },
  })
  if (!response.ok) throw new AiApiError(response.status, 'status_unavailable')
  const data = (await response.json()) as Partial<AiApiStatus>
  return {
    configured: data.configured === true,
    model: typeof data.model === 'string' ? data.model : 'claude-opus-5-5',
    provider: data.provider === 'kimi' ? 'kimi' : 'claude',
  }
}

export async function requestAiDesign(
  input: RequestInput,
  signal?: AbortSignal,
): Promise<AiRemoteResult> {
  const payload = {
    prompt: input.prompt.slice(0, 2200),
    locale: input.locale,
    attachments: compactAttachments(input.attachments ?? []),
    skill: input.skill ?? null,
    previous: input.previous
      ? {
          intent: input.previous.intent ?? null,
          artboard: input.previous.artboard,
          summary: input.previous.summary,
        }
      : null,
    autoPrompt: input.autoPrompt === true,
  }
  let response: Response
  try {
    response = await fetch('/api/design', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new AiApiError(0, 'network_error', error instanceof Error ? error.message : undefined)
  }
  let data: unknown = null
  try {
    data = await response.json()
  } catch {
    data = null
  }
  if (!response.ok) {
    const body = (data ?? {}) as { error?: string; message?: string }
    throw new AiApiError(
      response.status,
      typeof body.error === 'string' ? body.error : 'api_failed',
      body.message,
    )
  }
  const result = (data ?? {}) as Partial<AiRemoteResult>
  if (
    (result.provider !== 'claude' && result.provider !== 'kimi') ||
    typeof result.model !== 'string' ||
    !isPlan(result.plan)
  ) {
    throw new AiApiError(response.status, 'invalid_response')
  }
  return result as AiRemoteResult
}

export function isPlan(value: unknown): value is AiDesignPlan {
  if (!value || typeof value !== 'object') return false
  const plan = value as Partial<AiDesignPlan>
  return (
    typeof plan.layout === 'string' &&
    typeof plan.title === 'string' &&
    typeof plan.reply === 'string' &&
    typeof plan.width === 'number' &&
    typeof plan.height === 'number' &&
    !!plan.palette &&
    typeof plan.palette === 'object'
  )
}
