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
