import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { trackerMiddleware } from './sheets.mjs'

const tracker = trackerMiddleware(process.env)
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' }
const server = createServer((req, res) => tracker(req, res, async () => {
  const path = req.url?.split('?')[0]
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const file = path === '/' ? '/index.html' : path
  if (!/^\/(?:index\.html|favicon\.svg|icons\.svg|assets\/[\w.-]+\.(?:js|css|png|svg))$/.test(file ?? '')) {
    res.writeHead(404).end()
    return
  }
  try {
    const content = await readFile(new URL('../dist' + file, import.meta.url))
    res.writeHead(200, {
      'Content-Type': mime[extname(file)],
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': file.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    }).end(req.method === 'HEAD' ? undefined : content)
  } catch {
    res.writeHead(404).end()
  }
}))
server.listen(Number(process.env.PORT || 3000))
