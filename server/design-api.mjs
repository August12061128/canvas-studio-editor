import { createClaudeProvider } from './claude.mjs'
import { createKimiProvider } from './kimi.mjs'
import { MAX_BODY, cleanRequest, ProviderError } from './design-plan.mjs'

function sendJson(res, status, payload) {
  if (res.writableEnded || res.destroyed) return
  const body = JSON.stringify(payload)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(body)
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('body_too_large'), { code: 'body_too_large' }))
        req.pause()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (size > MAX_BODY) return
      try {
        const raw = Buffer.concat(chunks).toString('utf8')
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        reject(Object.assign(new Error('invalid_json'), { code: 'invalid_json' }))
      }
    })
    req.on('error', reject)
  })
}

function selectProvider(env, claude, kimi) {
  const requested = typeof env.AI_PROVIDER === 'string' ? env.AI_PROVIDER.trim().toLowerCase() : ''
  if (requested === 'kimi') return kimi
  if (requested === 'claude') return claude
  if (!claude.configured && kimi.configured) return kimi
  return claude
}

function providerErrorInfo(provider, error) {
  if (error instanceof ProviderError) {
    return { status: error.status, code: error.code }
  }
  if (typeof provider.errorInfo === 'function') {
    return provider.errorInfo(error)
  }
  return { status: 502, code: 'api_failed' }
}

export function createDesignApi(env = process.env) {
  const claude = createClaudeProvider(env)
  const kimi = createKimiProvider(env)
  const provider = selectProvider(env, claude, kimi)

  return async function designApi(req, res, next) {
    let url
    try {
      url = new URL(req.url ?? '/', 'http://localhost')
    } catch {
      if (next) next()
      return
    }
    const pathname = url.pathname

    if (pathname === '/api/ai-status') {
      if (req.method !== 'GET') {
        sendJson(res, 405, { error: 'method_not_allowed' })
        return
      }
      sendJson(res, 200, {
        provider: provider.name,
        configured: provider.configured,
        model: provider.model,
        reasoningEffort: provider.reasoningEffort || null,
        mode: provider.configured ? provider.name : 'local',
      })
      return
    }

    if (pathname !== '/api/design') {
      if (next) next()
      else sendJson(res, 404, { error: 'not_found' })
      return
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'method_not_allowed' })
      return
    }
    if (!provider.configured) {
      const keyName = provider.name === 'kimi' ? 'KIMI_API_KEY' : 'ANTHROPIC_API_KEY'
      sendJson(res, 503, {
        error: 'not_configured',
        message: `Set ${keyName} on the server to enable ${provider.name} generation.`,
        provider: provider.name,
        model: provider.model,
      })
      return
    }

    let body
    try {
      body = await readJson(req)
    } catch (error) {
      sendJson(res, error?.code === 'body_too_large' ? 413 : 400, {
        error: error?.code ?? 'invalid_json',
      })
      return
    }

    const input = cleanRequest(body)
    if (!input.prompt && !input.textAttachment && !input.skill && !input.image) {
      sendJson(res, 400, { error: 'empty_request' })
      return
    }

    const controller = new AbortController()
    const abort = () => {
      if (!res.writableEnded) controller.abort()
    }
    req.on('aborted', abort)
    res.on('close', abort)

    try {
      const result = await provider.generate(input, controller.signal)
      sendJson(res, 200, {
        provider: provider.name,
        model: result.model || provider.model,
        plan: result.plan,
      })
    } catch (error) {
      if (controller.signal.aborted) return
      const info = providerErrorInfo(provider, error)
      console.error(`[${provider.name}-design]`, info.code, error?.message ?? error)
      sendJson(res, info.status, { error: info.code, model: provider.model })
    } finally {
      req.off('aborted', abort)
      res.off('close', abort)
    }
  }
}
