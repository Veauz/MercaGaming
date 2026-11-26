import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApi } from './api.mjs'

const dist = fileURLToPath(new URL('../dist', import.meta.url))
const defaultData = fileURLToPath(new URL('../.data/accounts.json', import.meta.url))
const api = createApi(process.env.MERCAGAMING_DATA ?? defaultData)
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
}

async function staticFile(req, res) {
  try {
    const url = new URL(req.url, 'http://localhost')
    const path = decodeURIComponent(url.pathname)
    const file = resolve(dist, path === '/' ? 'index.html' : `.${path}`)
    if (!['GET', 'HEAD'].includes(req.method) || !file.startsWith(dist + sep) ||
        path.split(/[\\/]/).some((segment) => segment.startsWith('.'))) throw new Error()
    const metadata = await stat(file)
    if (!metadata.isFile()) throw new Error()
    res.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Content-Length': metadata.size,
      'X-Content-Type-Options': 'nosniff',
    })
    if (req.method === 'HEAD') return res.end()
    createReadStream(file).on('error', () => res.destroy()).pipe(res)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Página no encontrada.')
  }
}

const port = Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? '127.0.0.1'
createServer((req, res) => api(req, res, () => staticFile(req, res))).listen(port, host, () => {
  console.log(`MercaGaming en http://${host}:${port}`)
})
