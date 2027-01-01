import { test } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { build } from 'esbuild'
test('tracking distinguishes Instagram, store clicks, samples and edited results without financial data', async () => {
  const module = await build({
    entryPoints: ['src/client/analytics.ts'],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'metrics',
    define: { 'import.meta.env.PUBLIC_MIXPANEL_TOKEN': '""' },
  })
  const w = new JSDOM(
    '<a class="instagram" href="https://www.instagram.com/zenlot_app/">Instagram</a><a href="https://apps.apple.com/" data-store="ios">iOS</a><button data-load>Sample</button><div class="controls"><input value="314159"></div><div class="resultPrompt"></div>',
    { runScripts: 'outside-only' },
  ).window
  const metrics = w.eval(module.outputFiles[0].text + ';metrics')
  const events = []
  metrics.bindEvents((name, props) => events.push([name, props]))
  w.document.addEventListener('click', (e) => e.preventDefault())
  for (const b of w.document.querySelectorAll('a,button')) b.click()
  const input = w.document.querySelector('input')
  w.document.querySelector('.resultPrompt').classList.add('edited')
  for (let i = 0; i < 2; i++) input.dispatchEvent(new w.Event('input', { bubbles: true }))
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(
    events.map((e) => e[0]),
    [
      'website_page_viewed',
      'instagram_clicked',
      'app_store_clicked',
      'sample_plan_loaded',
      'risk_calculator_started',
      'risk_calculation_completed',
    ],
  )
  assert.equal(events[1][1].placement, 'footer')
  assert.equal(events[2][1].platform, 'iOS')
  assert(!JSON.stringify(events).includes('314159'))
  w.close()
})
