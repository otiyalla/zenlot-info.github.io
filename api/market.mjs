import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
const symbols = JSON.parse(
  readFileSync(new URL('../src/content/catalog.json', import.meta.url), 'utf8'),
)
export function createProvider(env, request = fetch) {
  // A quota applies to the provider, even when visitors switch symbols.
  const resumeAt = new Map()

  async function query(url, params) {
    try {
      const u = new URL(url)
      if (resumeAt.get(u.host) > Date.now()) return { status: 429 }
      u.search = new URLSearchParams(params)
      const r = await request(u, { signal: AbortSignal.timeout(7500), redirect: 'error' })
      const body = r.ok ? await r.json() : { status: r.status }
      if (r.status === 429 || Number(body?.code) === 429) {
        const retry = r.headers.get('retry-after') || ''
        const deadline = /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry)
        resumeAt.set(
          u.host,
          Number.isFinite(deadline) && deadline > Date.now() ? deadline : Date.now() + 60000,
        )
        return { status: 429 }
      }
      return body
    } catch (e) {
      return { status: e.cause?.code || 'offline' }
    }
  }
  const fmp = (path, params = {}) =>
    env.FMP_API_KEY
      ? query('https://financialmodelingprep.com/stable/' + path, {
          ...params,
          apikey: env.FMP_API_KEY,
        })
      : null
  const twelve = (s) =>
    env.TWELVEDATA_API_KEY
      ? query('https://api.twelvedata.com/exchange_rate', {
          symbol: s.slice(0, 3) + '/' + s.slice(3),
          apikey: env.TWELVEDATA_API_KEY,
        })
      : {}

  return { fmp, twelve }
}
export function market({ fmp, twelve }, limit = 8) {
  const accounts = new Set('USD EUR GBP JPY CAD AUD CHF CNY INR'.split(' '))
  let catalog = symbols,
    source = 'Zenlot',
    refreshAt = 0
  async function refresh() {
    if (Date.now() < refreshAt) return
    refreshAt = Date.now() + 3600000
    const rows = await fmp('forex-list')
    if (!Array.isArray(rows)) return
    const next = [...new Set(rows.map((x) => x.symbol).filter((s) => /^[A-Z]{6}$/.test(s)))].sort()
    if (next.length >= catalog.length * 0.95 && next.includes('EURUSD')) {
      catalog = next
      source = 'FMP · ' + new Date().toISOString().slice(0, 10)
    }
  }
  const cache = new Map(),
    pending = new Map(),
    calls = []
  const recent = (t) => Number.isFinite(t) && Date.now() - t < 300000 && t <= Date.now() + 15000
  async function direct(s) {
    const cached = cache.get(s)
    // A failed refresh must not discard a price that is still under five minutes old.
    const usable = () => (cached && recent(cached.time) ? cached : null)
    if (cached && Date.now() - cached.fetched < 60000) return usable()
    if (pending.has(s)) return pending.get(s)
    const task = (async () => {
      while (calls.length && Date.now() - calls[0] >= 60000) calls.shift()
      if (calls.length >= limit) return usable()
      calls.push(Date.now())
      const raw = await twelve(s)
      let rate = Number(raw?.rate),
        time = Number(raw?.timestamp) * 1000,
        provider = 'Twelve Data'
      if (!recent(time) || !(rate > 0 && Number.isFinite(rate))) {
        const data = await fmp('quote', { symbol: s })
        const row = Array.isArray(data) && data.find((v) => v.symbol === s)
        rate = Number(row?.price)
        time = Number(row?.timestamp) * 1000
        provider = 'FMP'
      }
      const row = { rate, time, provider, fetched: Date.now(), path: s }
      if (!recent(time) || !(rate > 0 && Number.isFinite(rate))) {
        cache.set(s, { ...usable(), fetched: Date.now() })
        return usable()
      }
      cache.set(s, row)
      cache.set(s.slice(3) + s.slice(0, 3), { ...row, rate: 1 / rate, path: '1 / ' + s })
      return row
    })()
    pending.set(s, task)
    try {
      return await task
    } finally {
      pending.delete(s)
    }
  }
  async function leg(a, b) {
    const major = ['EUR', 'GBP', 'AUD', 'NZD', 'XAU', 'XAG', 'USD', 'CAD', 'CHF', 'JPY']
    const rank = (c) => (major.includes(c) ? major.indexOf(c) : 99)
    const inverse = rank(b) < rank(a)
    for (const reverse of [inverse, !inverse]) {
      const x = await direct(reverse ? b + a : a + b)
      if (x) return reverse ? { ...x, rate: 1 / x.rate, path: '1 / ' + x.path } : x
    }
    return null
  }
  async function get(a, b) {
    const v = await leg(a, b)
    if (v || a === 'USD' || b === 'USD') return v
    const [l, r] = await Promise.all([leg(a, 'USD'), leg('USD', b)])
    if (!l || !r || Math.abs(l.time - r.time) > 120000) return null
    return {
      rate: l.rate * r.rate,
      time: Math.min(l.time, r.time),
      provider: [...new Set([l.provider, r.provider])].join(' + '),
      path: 'via USD',
    }
  }

  return async (path) => {
    if (path === 'catalog') {
      await refresh()
      return { catalog, source }
    }
    const match = /^(entry|convert)\/([A-Z]{3})([A-Z]{3})$/.exec(path)
    if (!match) return null
    const [, type, a, b] = match
    if (
      type === 'entry'
        ? !catalog.includes(a + b)
        : !accounts.has(b) || !catalog.some((x) => x.endsWith(a))
    )
      return null
    const data = await get(a, b)
    return data && recent(data.time) && data.rate > 0 && Number.isFinite(data.rate) ? data : null
  }
}

// Only the Node process reads credentials. No provider configuration enters dist.
// allowedOrigin lets the standalone server accept the public site from another domain.
export function middleware(env = process.env, allowedOrigin = '') {
  const keys = env.MARKET_ENV_FILE ? parseEnv(readFileSync(env.MARKET_ENV_FILE, 'utf8')) : env
  const lookup = market(createProvider(keys), Number(env.MARKET_REQUESTS_PER_MINUTE) || 8)
  return async (req, res, next) => {
    if (!req.url.startsWith('/api/market/')) return next()
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const crossSite =
      req.headers['sec-fetch-site'] === 'cross-site' &&
      !(allowedOrigin && req.headers.origin === allowedOrigin)
    if (req.method !== 'GET' || crossSite) {
      res.writeHead(403)
      return res.end('{}')
    }
    try {
      const answer = await lookup(req.url.slice('/api/market/'.length))
      res.writeHead(answer ? 200 : 503)
      // The browser compares quote times with this clock instead of its own.
      res.end(JSON.stringify(answer ? { ...answer, now: Date.now() } : {}))
    } catch {
      res.writeHead(503)
      res.end('{}')
    }
  }
}
