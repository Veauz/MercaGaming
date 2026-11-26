import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { createApi } from './server/api.mjs'

export default defineConfig(({ command }) => {
  const plugins = [react()]
  if (command === 'serve') {
    const api = createApi(fileURLToPath(new URL('./.data/accounts.json', import.meta.url)))
    plugins.push({
      name: 'mercagaming-api',
      configureServer(server) { server.middlewares.use(api) },
      configurePreviewServer(server) { server.middlewares.use(api) },
    })
  }

  return {
    plugins,
    server: {
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**', '**/db.json'] },
    },
  }
})
