import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDesignApi } from './design-api.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const dist = path.join(root, 'dist')

function loadDotEnv(file) {
  if (!existsSync(file)) return
  let raw
  try {
    raw = readFileSync(file, 'utf8')
  } catch {
    return
  }
  for (const line of raw.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line)
    if (!match) continue
    const [, key, rest] = match
    if (process.env[key] !== undefined) continue
    let value = rest.trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    process.env[key] = value.replace(/\\n/g, '\n')
  }
}

loadDotEnv(path.join(root, '.env'))
loadDotEnv(path.join(root, '.env.local'))

const api = createDesignApi(process.env)
const port = Number(process.env.PORT || 4173)
const host = process.env.HOST || '127.0.0.1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
}

function notFound(res) {
  res.statusCode = 404
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.end('Not found')
}

async function serveStatic(req, res, pathname) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    notFound(res)
    return
  }
  if (decoded.includes('\0')) {
    notFound(res)
    return
  }
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '')
  let file = path.resolve(dist, relative)
  if (!file.startsWith(dist + path.sep) && file !== dist) {
    notFound(res)
    return
  }
  let info = null
  try {
    info = statSync(file)
  } catch {
    info = null
  }
  if (!info || !info.isFile()) {
    if (path.extname(decoded)) {
      notFound(res)
      return
    }
    file = path.join(dist, 'index.html')
    try {
      info = statSync(file)
    } catch {
      res.statusCode = 503
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end('Build not found. Run `npm run build` first.')
      return
    }
  }
  const data = await readFile(file)
  const ext = path.extname(file).toLowerCase()
  res.statusCode = 200
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream')
  res.setHeader(
    'Cache-Control',
    file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
  )
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(data)
}

const server = createServer((req, res) => {
  const url = req.url ?? '/'
  if (url.startsWith('/api/')) {
    Promise.resolve(api(req, res, () => notFound(res))).catch((error) => {
      console.error('[server]', error)
      if (!res.writableEnded) {
        res.statusCode = 500
        res.end('Internal error')
      }
    })
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405
    res.end('Method not allowed')
    return
  }
  serveStatic(req, res, new URL(url, 'http://localhost').pathname).catch((error) => {
    console.error('[static]', error)
    if (!res.writableEnded) {
      res.statusCode = 500
      res.end('Internal error')
    }
  })
})

server.listen(port, host, () => {
  const requested = (process.env.AI_PROVIDER || '').trim().toLowerCase()
  const kimiKey = process.env.KIMI_API_KEY || process.env.MOONSHOT_API_KEY
  const claudeKey = process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN
  const provider = requested === 'kimi' || (!requested && !claudeKey && kimiKey) ? 'kimi' : 'claude'
  const configured = provider === 'kimi' ? Boolean(kimiKey) : Boolean(claudeKey)
  console.log(`UI editor server: http://${host}:${port}`)
  console.log(`AI provider: ${provider} (${configured ? 'configured' : 'not configured, local fallback'})`)
})
