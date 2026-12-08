import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createDesignApi } from './server/design-api.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const read = (key: string) => env[key] || process.env[key]
  const api = createDesignApi({
    AI_PROVIDER: read('AI_PROVIDER'),
    KIMI_API_KEY: read('KIMI_API_KEY'),
    MOONSHOT_API_KEY: read('MOONSHOT_API_KEY'),
    KIMI_BASE_URL: read('KIMI_BASE_URL'),
    MOONSHOT_BASE_URL: read('MOONSHOT_BASE_URL'),
    KIMI_MODEL: read('KIMI_MODEL'),
    KIMI_REASONING_EFFORT: read('KIMI_REASONING_EFFORT'),
    ANTHROPIC_API_KEY: read('ANTHROPIC_API_KEY'),
    ANTHROPIC_AUTH_TOKEN: read('ANTHROPIC_AUTH_TOKEN'),
    ANTHROPIC_API_BASE_URL: read('ANTHROPIC_API_BASE_URL'),
    ANTHROPIC_MODEL: read('ANTHROPIC_MODEL'),
  })

  return {
    plugins: [
      react(),
      {
        name: 'claude-design-api',
        configureServer(server) {
          server.middlewares.use(api)
        },
      },
    ],
  }
})
