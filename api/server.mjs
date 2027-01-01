// Optional standalone quote process behind a reverse proxy. No static site files.
import { createServer } from 'node:http'
import { middleware } from './market.mjs'
const origin = process.env.SITE_ORIGIN || 'https://info.zenlot.net'
const handle = middleware(process.env, origin)
createServer((req, res) => {
  if (req.headers.origin && req.headers.origin !== origin) {
    res.writeHead(403).end()
    return
  }
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Vary', 'Origin')
  handle(req, res, () => res.writeHead(404).end())
}).listen(Number(process.env.PORT || 4322), '127.0.0.1')
