import { test } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM, VirtualConsole } from 'jsdom'
import { build } from 'esbuild'
import fs from 'node:fs'
const bundle = await build({
  entryPoints: ['src/client/site.js'],
  bundle: true,
  write: false,
  format: 'iife',
  define: {
    'import.meta.env.PUBLIC_MIXPANEL_TOKEN': '""',
    'import.meta.env.PUBLIC_QUOTES_URL': '"/api"',
  },
})
const client = bundle.outputFiles[0].text
const paths = [...fs.readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(
  (m) => new URL(m[1]).pathname,
)
const tick = () => new Promise((resolve) => setImmediate(resolve))
async function open(path, session = {}, fetch = async () => ({ ok: false })) {
  const errors = []
  const log = new VirtualConsole()
  log.on('jsdomError', (e) => errors.push(e))
  const dom = new JSDOM(fs.readFileSync('dist' + path + 'index.html', 'utf8'), {
    url: 'https://info.zenlot.net' + path,
    pretendToBeVisual: true,
    runScripts: 'outside-only',
    virtualConsole: log,
  })
  const w = dom.window
  w.matchMedia = () => ({ matches: false, addEventListener() {} })
  w.ResizeObserver = class {
    observe() {}
  }
  w.HTMLElement.prototype.scrollIntoView = () => {}
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  w.scrollTo = () => {}
  w.fetch = fetch
  Object.assign(w.sessionStorage, session)
  w.eval(client)
  await tick()
  const $ = (s) => w.document.querySelector(s)
  return {
    w,
    $,
    check() {
      w.close()
      if (errors.length) throw errors[0]
    },
  }
}
test('static site includes every localized page and social asset', async () => {
  assert.equal(new Set(paths).size, 32)
  for (const path of paths) {
    const { w, $, check } = await open(path)
    const d = w.document
    const lang = d.documentElement.lang
    assert.equal(d.querySelectorAll('h1').length, 1, path)
    assert.equal(new URL($('link[rel=canonical]').href).pathname, path)
    assert.equal(d.querySelectorAll('[hreflang]').length, 5)
    assert.equal($('.langChoice').value, lang)
    assert.equal($('footer .instagram').href, 'https://www.instagram.com/zenlot_app/')
    assert.equal(
      new URL($('meta[property="og:image"]').content).pathname,
      '/brand/og-' + lang + '.png',
    )
    assert(fs.existsSync('dist/brand/og-' + lang + '.png'))
    for (const a of d.links) {
      if (a.host !== w.location.host) continue
      assert(paths.includes(a.pathname) || fs.existsSync('dist' + a.pathname), path + ' ' + a.href)
    }
    for (const img of d.images) {
      assert(img.hasAttribute('alt'))
      if (img.src) assert(fs.existsSync('dist' + new URL(img.src).pathname), img.src)
    }
    if ($('.tradePicker')) assert.match($('.gradeNumber').textContent, /^59$/)
    if ($('.risk')) assert.match($('.output strong').textContent, /0[.,]66/)
    if ($('.book')) {
      $('.book input[value=journal]').click()
      assert.equal(d.querySelectorAll('.sheetTabs span').length, 2)
      assert($('.workbookDownload').href.endsWith('/sample-' + lang + '.xlsx'))
    }
    if ($('.reviewPanel')) {
      assert($('.demoConfirm').disabled)
      $('[data-match=link]').click()
      $('.clockCheck input').click()
      assert(!$('.demoConfirm').disabled)
    }
    if ($('.week')) {
      $('.earlyPreview').click()
      assert($('.zoom').open)
      $('.closeZoom').click()
    }
    check()
  }
})
test('sample week, verdict, results and tab-only transfer', async () => {
  const { w, $, check } = await open('/')
  for (let i = 0; i < 5; i++) {
    $('[data-day="' + i + '"]').click()
    assert.equal($('.tradePair').textContent, $('.ticker div').firstChild.textContent)
    $('.verdictActions [data-load]').click()
    assert.equal($('[name=pair]').value, $('.tradePair').textContent)
    assert(!$('.resultPrompt').classList.contains('edited'))
  }
  $('.reset').click()
  $('[data-level=stop][data-pips="30"]').click()
  assert($('.resultPrompt').classList.contains('edited'))
  const jump = $('.risk a[data-page="risk-calculator"]')
  jump.addEventListener('click', (e) => e.preventDefault())
  jump.click()
  const next = await open('/risk-calculator/', { ...w.sessionStorage })
  assert.equal(next.$('.output strong').textContent, '0.33 lots')
  assert.equal(next.$('[name=stop]').value, $('[name=stop]').value)
  next.check()
  check()
})
test('live input selects a fresh price and keeps manual entry on failure', async () => {
  const requests = []
  const { w, $, check } = await open('/risk-calculator/', {}, async (url) => {
    requests.push(url.pathname)
    if (url.pathname === '/api/entry/GBPUSD')
      return {
        ok: true,
        json: async () => ({ rate: 1.29, time: Date.now(), provider: 'Test', path: 'GBPUSD' }),
      }
    return { ok: false }
  })
  async function choose(symbol) {
    const input = $('[name=search]')
    input.value = symbol
    input.dispatchEvent(new w.Event('input', { bubbles: true }))
    $('.pairs [role=option]').click()
    await tick()
  }
  await choose('GBPUSD')
  assert.equal(Number($('[name=entry]').value), 1.29)
  assert.equal(Number($('[name=stop]').value), 1.2885)
  assert.equal(Number($('[name=target]').value), 1.292)
  await choose('AUDUSD')
  assert.equal($('.priceState').dataset.mode, 'missing')
  const entry = $('[name=entry]')
  entry.value = '0.65'
  entry.dispatchEvent(new w.Event('input', { bubbles: true }))
  assert.equal($('.priceState').dataset.mode, 'manual')
  assert.equal($('.output strong').textContent, '0.66 lots')
  assert.deepEqual(requests, ['/api/catalog', '/api/entry/GBPUSD', '/api/entry/AUDUSD'])
  check()
})
test('no page leaves the same English copy in every translation', async () => {
  const names =
    /^(Zenlot|App Store|Google Play|MetaTrader 4|MT4 · HTML|Statement\.htm|(Instagram )?@zenlot_app|(USD|EUR|GBP|JPY|CAD|AUD|CHF|CNY|INR)( [\d.,]+)?|[A-Z]{3}\/[A-Z]{3}( · [A-Z]{3}\/[A-Z]{3})?|zenlot-report-\S+)$/
  async function copy(path) {
    const { w, check } = await open(path)
    const found = new Set()
    const walk = w.document.createTreeWalker(w.document.getElementById('zwk'), 4)
    while (walk.nextNode())
      if (!walk.currentNode.parentElement.closest('.langChoice'))
        found.add(walk.currentNode.data.trim().replace(/\s+/g, ' '))
    for (const attr of ['aria-label', 'placeholder', 'alt'])
      for (const el of w.document.querySelectorAll('[' + attr + ']'))
        found.add(el.getAttribute(attr))
    check()
    return found
  }
  for (const path of paths.filter((p) => !/^\/(fr|es|hi)\//.test(p))) {
    const translated = await Promise.all(['/fr', '/es', '/hi'].map((l) => copy(l + path)))
    const missed = [...(await copy(path))].filter(
      (s) => /[A-Za-z]{3}/.test(s) && !names.test(s) && translated.every((set) => set.has(s)),
    )
    assert.deepEqual(missed, [], path)
  }
})
test('every sample trade is sized with a labelled rate when quotes are down', async () => {
  const { w, $, check } = await open('/')
  for (let i = 0; i < 5; i++) {
    $('[data-day="' + i + '"]').click()
    $('.verdictActions [data-load]').click()
    await tick()
    assert.match($('.output strong').textContent, /^\d+\.\d\d lots$/)
    if (!$('[name=pair]').value.endsWith('USD'))
      assert.match($('.fxinfo').textContent, /Sample rate$/)
  }
  $('[name=entry]').value = '191'
  $('[name=entry]').dispatchEvent(new w.Event('input', { bubbles: true }))
  await tick()
  assert.equal($('.output strong').textContent, 'A fresh conversion rate is required.')
  assert.doesNotMatch($('.fxinfo').textContent, /Sample/)
  check()
})
test('quotes are accepted when the device clock is wrong', async () => {
  for (const drift of [-360000, 360000]) {
    const now = Date.now() + drift
    const { w, $, check } = await open('/risk-calculator/', {}, async (url) =>
      url.pathname === '/api/entry/JPYUSD'
        ? {
            ok: true,
            json: async () => ({ rate: 0.00642, time: now - 20000, now, provider: 'T', path: '' }),
          }
        : { ok: false },
    )
    const input = $('[name=search]')
    input.value = 'JPYUSD'
    input.dispatchEvent(new w.Event('input', { bubbles: true }))
    $('#pair-JPYUSD').click()
    await tick()
    assert.equal($('.priceState').dataset.mode, 'live')
    assert.equal($('[name=entry]').value, '0.00642')
    assert.match($('.output strong').textContent, /lots$/)
    check()
  }
})
test('root language links redirect without carrying the lang parameter', () => {
  const html = fs.readFileSync('dist/index.html', 'utf8')
  const script = html.match(/<script>(\s*try \{\s*const base[\s\S]*?)<\/script>/)[1]
  let target
  const store = new Map()
  new Function('document', 'location', 'localStorage', 'navigator', 'matchMedia', script)(
    { documentElement: { dataset: { base: '/' } } },
    { pathname: '/', search: '?lang=fr&p=1', hash: '#faq', replace: (url) => (target = url) },
    { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    { language: 'en' },
    () => ({ matches: false }),
  )
  assert.equal(target, '/fr/?p=1#faq')
})
test('the picker offers gold and silver only as the base', async () => {
  const catalog = ['EURUSD', 'XAUUSD', 'XAGEUR', 'USDXAU', 'EURXAG']
  const { w, $, check } = await open('/risk-calculator/', {}, async (url) =>
    url.pathname === '/api/catalog'
      ? { ok: true, json: async () => ({ catalog, source: 'T' }) }
      : { ok: false },
  )
  await tick()
  const input = $('[name=search]')
  for (const [query, expected] of [
    ['XAU', ['pair-XAUUSD']],
    ['XAG', ['pair-XAGEUR']],
    ['USDXAU', []],
  ]) {
    input.value = query
    input.dispatchEvent(new w.Event('input', { bubbles: true }))
    assert.deepEqual(
      [...w.document.querySelectorAll('.pairs [role=option]')].map((el) => el.id),
      expected,
    )
  }
  check()
})
