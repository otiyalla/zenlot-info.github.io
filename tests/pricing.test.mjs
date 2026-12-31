import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canSize, pipFor, priceDigits, sampleRate } from '../src/client/pricing.js'
test('common instruments keep the app pip', () => {
  for (const [symbol, price, pip] of [
    ['EURUSD', 1.085, 0.0001],
    ['EURGBP', 0.857, 0.0001],
    ['USDMXN', 18, 0.0001],
    ['USDJPY', 156, 0.01],
    ['GBPJPY', 210, 0.01],
    ['XAUUSD', 4000, 0.1],
    ['XAGUSD', 50, 0.01],
  ])
    assert.equal(pipFor(symbol, price), pip, symbol)
  assert.equal(priceDigits('EURUSD', 1.085), 5)
  assert.equal(priceDigits('USDJPY', 156), 3)
  assert.equal(priceDigits('XAUUSD', 4000), 2)
})
test('extreme quotes get usable stops and keep their precision', () => {
  for (const [symbol, price] of [
    ['USDINR', 88.5],
    ['USDKRW', 1440],
    ['USDVND', 26000],
    ['USDHUF', 330],
    ['XAUJPY', 620000],
    ['JPYUSD', 0.00642],
    ['KRWUSD', 0.000694],
    ['IDRUSD', 0.0000612],
  ]) {
    const share = (15 * pipFor(symbol, price)) / price
    assert(share > 0.0003 && share < 0.005, symbol + ' ' + share)
    const shown = Number(price.toFixed(priceDigits(symbol, price)))
    assert(Math.abs(shown / price - 1) < 0.0001, symbol + ' ' + shown)
  }
})
test('sample rates cross through USD', () => {
  assert.equal(sampleRate('JPY', 'USD'), 1 / 150)
  assert.equal(sampleRate('USD', 'JPY'), 150)
  assert.equal(sampleRate('KRW', 'USD'), 0)
})
test('pairs quoted in metal are not sizeable', () => {
  for (const symbol of ['USDXAU', 'EURXAG', 'JPYXAU']) assert.equal(canSize(symbol), false, symbol)
  for (const symbol of ['XAUUSD', 'XAGEUR', 'EURUSD', 'USDXAF', 'USDXPF'])
    assert.equal(canSize(symbol), true, symbol)
})
