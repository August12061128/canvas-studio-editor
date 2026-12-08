import { z } from 'zod'
import {
  DesignPlanSchema,
  SYSTEM_PROMPT,
  buildBrief,
  normalizePlan,
  ProviderError,
} from './design-plan.mjs'

export const KIMI_DEFAULT_MODEL = 'kimi-k3.1-pro'
export const KIMI_CN_BASE_URL = 'https://api.moonshot.cn/v1'
export const KIMI_INTL_BASE_URL = 'https://api.moonshot.ai/v1'

const REASONING_LEVELS = new Set(['low', 'high', 'max'])
const DEFAULT_K3_REASONING = 'low'

function endpointFromBase(value) {
  const base = (value || KIMI_CN_BASE_URL).trim().replace(/\/+$/, '')
  if (/\/chat\/completions$/i.test(base)) return base
  if (/\/v1$/i.test(base)) return `${base}/chat/completions`
  return `${base}/v1/chat/completions`
}

function jsonSchema() {
  const schema = z.toJSONSchema(DesignPlanSchema)
  delete schema.$schema
  return schema
}

function messageText(content) {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part?.type === 'text' && typeof part.text === 'string') return part.text
        return ''
      })
      .join('')
  }
  return ''
}

function parseJsonContent(value) {
  let raw = value.trim()
  if (!raw) throw new ProviderError(502, 'invalid_output')
  if (raw.startsWith('```')) {
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim()
  }
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start >= 0 && end > start) raw = raw.slice(start, end + 1)
  try {
    return JSON.parse(raw)
  } catch {
    throw new ProviderError(502, 'invalid_output')
  }
}

function errorInfo(error) {
  if (error instanceof ProviderError) {
    return { status: error.status, code: error.code }
  }
  if (error?.name === 'AbortError') {
    return { status: 504, code: 'timeout' }
  }
  if (error instanceof TypeError) {
    return { status: 504, code: 'connection_failed' }
  }
  return { status: 502, code: 'api_failed' }
}

function statusInfo(status) {
  if (status === 401) return { status: 502, code: 'auth_failed' }
  if (status === 403) return { status: 502, code: 'permission_denied' }
  if (status === 429) return { status: 429, code: 'rate_limited' }
  if (status === 404) return { status: 502, code: 'model_not_found' }
  if (status === 400 || status === 422) return { status: 502, code: 'bad_request' }
  return { status: 502, code: 'api_failed' }
}

function buildMessages(input, extraSchema) {
  const parts = []
  if (input.image) {
    parts.push({
      type: 'image_url',
      image_url: { url: input.image.dataUrl },
    })
  }
  const schemaNote = extraSchema
    ? `\n\nReturn ONLY a JSON object matching this JSON Schema:\n${JSON.stringify(extraSchema)}`
    : ''
  parts.push({
    type: 'text',
    text: `Design brief:\n${JSON.stringify(buildBrief(input), null, 2)}${schemaNote}`,
  })
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: parts },
  ]
}

export function createKimiProvider(env = process.env) {
  const apiKey =
    typeof env.KIMI_API_KEY === 'string'
      ? env.KIMI_API_KEY.trim()
      : typeof env.MOONSHOT_API_KEY === 'string'
        ? env.MOONSHOT_API_KEY.trim()
        : ''
  const baseURL = env.KIMI_BASE_URL || env.MOONSHOT_BASE_URL || KIMI_CN_BASE_URL
  const model =
    typeof env.KIMI_MODEL === 'string' && env.KIMI_MODEL.trim()
      ? env.KIMI_MODEL.trim()
      : KIMI_DEFAULT_MODEL
  const requestedEffort =
    typeof env.KIMI_REASONING_EFFORT === 'string'
      ? env.KIMI_REASONING_EFFORT.trim().toLowerCase()
      : ''
  const reasoningEffort = REASONING_LEVELS.has(requestedEffort)
    ? requestedEffort
    : requestedEffort === 'default' || requestedEffort === 'off'
      ? ''
      : /^kimi-k3\.1/i.test(model)
        ? DEFAULT_K3_REASONING
        : ''

  const schema = jsonSchema()
  const endpoint = endpointFromBase(baseURL)

  async function request(body, signal) {
    const timeout = AbortSignal.timeout(180_000)
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
    let response
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
        signal: combined,
      })
    } catch (error) {
      throw new ProviderError(504, 'connection_failed', error?.message)
    }

    let data = null
    try {
      data = await response.json()
    } catch {
      data = null
    }
    return { response, data }
  }

  return {
    name: 'kimi',
    model,
    reasoningEffort,
    configured: Boolean(apiKey),
    errorInfo,
    async generate(input, signal) {
      if (!apiKey) {
        throw new ProviderError(503, 'not_configured', 'KIMI_API_KEY is not set.')
      }

      const startedAt = Date.now()
      console.log('[kimi-design] start', {
        model,
        effort: reasoningEffort || 'default',
        image: Boolean(input.image),
        promptLength: input.prompt.length,
      })

      const body = {
        model,
        messages: buildMessages(input),
        max_tokens: 16000,
        stream: false,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'design_plan',
            strict: true,
            schema,
          },
        },
      }
      if (reasoningEffort) body.reasoning_effort = reasoningEffort

      let { response, data } = await request(body, signal)

      if (!response.ok && response.status === 400) {
        const message = JSON.stringify(data ?? {}).toLowerCase()
        const schemaIssue = /response_format|json_schema|json mode/.test(message)
        if (schemaIssue) {
          body.response_format = { type: 'json_object' }
          body.messages = buildMessages(input, schema)
          ;({ response, data } = await request(body, signal))
        }
      }

      if (!response.ok) {
        const info = statusInfo(response.status)
        const detail =
          data?.error?.message || data?.message || `Kimi request failed (${response.status})`
        console.error('[kimi-design]', info.code, detail, {
          ms: Date.now() - startedAt,
          status: response.status,
        })
        throw new ProviderError(info.status, info.code, detail)
      }

      const choice = data?.choices?.[0]
      console.log('[kimi-design] response', {
        ms: Date.now() - startedAt,
        finish: choice?.finish_reason,
        model: data?.model || model,
        usage: data?.usage
          ? {
              prompt: data.usage.prompt_tokens,
              completion: data.usage.completion_tokens,
              reasoning:
                data.usage.completion_tokens_details?.reasoning_tokens ??
                data.usage.reasoning_tokens,
            }
          : null,
      })
      if (choice?.finish_reason === 'length') {
        throw new ProviderError(502, 'truncated')
      }
      if (choice?.finish_reason === 'content_filter') {
        throw new ProviderError(422, 'refused')
      }

      const parsed = parseJsonContent(messageText(choice?.message?.content))
      const checked = DesignPlanSchema.safeParse(parsed)
      if (!checked.success) {
        throw new ProviderError(502, 'invalid_output')
      }

      return {
        plan: normalizePlan(checked.data, input.locale, input.skill),
        model: data?.model || model,
      }
    },
  }
}
