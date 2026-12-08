import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import {
  DesignPlanSchema,
  SYSTEM_PROMPT,
  buildBrief,
  normalizePlan,
  ProviderError,
} from './design-plan.mjs'

export const CLAUDE_DEFAULT_MODEL = 'claude-opus-5-5'

function buildUserContent(input) {
  const content = []
  if (input.image) {
    content.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: input.image.mediaType,
        data: input.image.data,
      },
    })
  }
  content.push({
    type: 'text',
    text: `Design brief:\n${JSON.stringify(buildBrief(input), null, 2)}`,
  })
  return content
}

function errorInfo(error) {
  if (error instanceof ProviderError) {
    return { status: error.status, code: error.code }
  }
  if (!error) return { status: 502, code: 'api_failed' }
  if (error instanceof Anthropic.AuthenticationError) {
    return { status: 502, code: 'auth_failed' }
  }
  if (error instanceof Anthropic.PermissionDeniedError) {
    return { status: 502, code: 'permission_denied' }
  }
  if (error instanceof Anthropic.RateLimitError) {
    return { status: 429, code: 'rate_limited' }
  }
  if (error instanceof Anthropic.BadRequestError) {
    return { status: 502, code: 'bad_request' }
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return { status: 504, code: 'connection_failed' }
  }
  if (error instanceof Anthropic.APIError) {
    return { status: 502, code: 'api_failed' }
  }
  return { status: 500, code: 'generation_failed' }
}

export function createClaudeProvider(env = process.env) {
  const apiKey = typeof env.ANTHROPIC_API_KEY === 'string' ? env.ANTHROPIC_API_KEY.trim() : ''
  const authToken =
    typeof env.ANTHROPIC_AUTH_TOKEN === 'string' ? env.ANTHROPIC_AUTH_TOKEN.trim() : ''
  const baseURL =
    typeof env.ANTHROPIC_API_BASE_URL === 'string' && env.ANTHROPIC_API_BASE_URL.trim()
      ? env.ANTHROPIC_API_BASE_URL.trim()
      : undefined
  const model =
    typeof env.ANTHROPIC_MODEL === 'string' && env.ANTHROPIC_MODEL.trim()
      ? env.ANTHROPIC_MODEL.trim()
      : CLAUDE_DEFAULT_MODEL

  let client = null
  if (apiKey || authToken) {
    try {
      client = new Anthropic({
        apiKey: apiKey || undefined,
        authToken: authToken || undefined,
        baseURL,
        maxRetries: 2,
      })
    } catch {
      client = null
    }
  }

  return {
    name: 'claude',
    model,
    configured: Boolean(client),
    errorInfo,
    async generate(input, signal) {
      if (!client) {
        throw new ProviderError(503, 'not_configured', 'ANTHROPIC_API_KEY is not set.')
      }
      const response = await client.messages.parse(
        {
          model,
          max_tokens: 16000,
          thinking: { type: 'adaptive' },
          output_config: {
            effort: 'medium',
            format: zodOutputFormat(DesignPlanSchema),
          },
          system: SYSTEM_PROMPT,
          messages: [{ role: 'user', content: buildUserContent(input) }],
        },
        { signal },
      )

      if (response.stop_reason === 'refusal') {
        throw new ProviderError(422, 'refused')
      }
      if (response.stop_reason === 'max_tokens') {
        throw new ProviderError(502, 'truncated')
      }
      if (!response.parsed_output) {
        throw new ProviderError(502, 'invalid_output')
      }

      return {
        plan: normalizePlan(response.parsed_output, input.locale, input.skill),
        model: response.model || model,
      }
    },
  }
}
