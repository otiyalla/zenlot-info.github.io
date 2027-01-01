import { test } from 'node:test'
import assert from 'node:assert/strict'
import { market } from '../api/market.mjs'
const tick = (rate, age = 0) => ({ rate, timestamp: Math.floor(Date.now() / 1000) - age })
test('market service restricts symbols, deduplicates lookups and reuses reciprocal prices', async () => {
  let hits = 0
  const lookup = market({
    twelve: async () => {
      hits++
      return tick(1.25)
    },
    fmp: async () => [],
  })
  assert.equal(await lookup('entry/AAAAAA'), null)
  assert.equal(await lookup('convert/USDZZZ'), null)
  assert.equal(hits, 0)
  const [a, b] = await Promise.all([lookup('entry/EURUSD'), lookup('entry/EURUSD')])
  assert.equal(a.rate, 1.25)
  assert.deepEqual(a, b)
  assert.equal((await lookup('convert/USDEUR')).rate, 0.8)
  assert.equal(hits, 1)
})
test('stale quotes fall back and never surface as fresh', async () => {
  const lookup = market({
    twelve: async () => tick(2, 360),
    fmp: async (_, args) => [{ symbol: args.symbol, price: 3, timestamp: tick(3).timestamp }],
  })
  assert.equal((await lookup('entry/EURUSD')).provider, 'FMP')
  assert.equal(
    await market({ twelve: async () => tick(2, 360), fmp: async () => [] })('entry/EURUSD'),
    null,
  )
})
test('cross conversion requires two fresh USD legs', async () => {
  const lookup = market({
    twelve: async (s) => tick({ EURUSD: 1.25, USDJPY: 140 }[s]),
    fmp: async () => [],
  })
  assert.equal((await lookup('convert/EURJPY')).rate, 175)
})
test('provider backoff spans symbols and keeps the other provider available', async () => {
  const { createProvider } = await import('../api/market.mjs')
  let requests = 0
  const p = createProvider({ FMP_API_KEY: 'test', TWELVEDATA_API_KEY: 'test' }, async (url) => {
    requests++
    return url.hostname === 'api.twelvedata.com'
      ? new Response('', { status: 429, headers: { 'retry-after': '120' } })
      : Response.json([])
  })
  assert.equal((await p.twelve('GBPUSD')).status, 429)
  assert.equal((await p.twelve('EURUSD')).status, 429)
  assert.equal(requests, 1)
  assert.deepEqual(await p.fmp('forex-list'), [])
  assert.equal(requests, 2)
})
test('a failed or over-budget refresh keeps a price that is still fresh', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 })
  let up = true
  const twelve = async () => (up ? tick(1.1) : { status: 429 })
  const failing = market({ twelve, fmp: async () => null })
  const limited = market({ twelve: async () => tick(1.1), fmp: async () => null }, 1)
  await failing('entry/EURUSD')
  await limited('entry/EURUSD')
  up = false
  t.mock.timers.tick(61000)
  assert.equal((await failing('entry/EURUSD')).rate, 1.1)
  await limited('entry/GBPUSD')
  assert.equal((await limited('entry/EURUSD')).rate, 1.1)
  t.mock.timers.tick(250000)
  assert.equal(await failing('entry/EURUSD'), null)
})
test('only the configured site may read quotes from another domain', async () => {
  const { middleware } = await import('../api/market.mjs')
  const site = 'https://info.zenlot.net'
  async function status(handle, origin) {
    let code
    const res = { setHeader() {}, writeHead: (c) => (code = c), end() {} }
    const headers = { 'sec-fetch-site': 'cross-site', origin }
    await handle({ url: '/api/market/catalog', method: 'GET', headers }, res)
    return code
  }
  assert.equal(await status(middleware({}, site), site), 200)
  assert.equal(await status(middleware({}, site), 'https://example.com'), 403)
  assert.equal(await status(middleware({}, site), undefined), 403)
  assert.equal(await status(middleware({}), undefined), 403)
})
