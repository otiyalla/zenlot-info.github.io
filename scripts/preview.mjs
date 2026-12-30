import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { middleware } from '../api/market.mjs'

const lookup = middleware()
const port = Number(process.env.PORT || 4321)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpeg': 'image/jpeg',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
}
const origin = 'http://127.0.0.1:' + port
// Preview only the built artifact and the same server-side quotes used by Astro dev.
createServer(async (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'no-store')
  if (req.headers.host !== '127.0.0.1:' + port || !['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(403).end()
    return
  }
  if (req.url.startsWith('/api/market/')) return lookup(req, res, () => res.writeHead(404).end())
  const path = new URL(origin + req.url).pathname
  try {
    if (!/^\/[a-zA-Z0-9_./-]*$/.test(path) || path.includes('..')) throw Error()
    if (!extname(path) && !path.endsWith('/')) {
      res.writeHead(308, { Location: path + '/' }).end()
      return
    }
    const file = path.endsWith('/') ? path + 'index.html' : path
    const payload = await readFile('dist' + file)
    res
      .writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
      .end(payload)
  } catch {
    const fallback = await readFile('dist/404.html').catch(() =>
      Buffer.from('Build the site with npm run build.'),
    )
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(fallback)
  }
}).listen(port, '127.0.0.1', () => console.log(origin))
