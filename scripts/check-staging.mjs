import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const dir = 'dist-staging/'
const base = new URL('https://otiyalla.github.io/zenlot-staging/')
assert(!existsSync(dir + 'CNAME'))
assert(!existsSync(dir + 'sitemap.xml'))
assert(existsSync(dir + '.nojekyll'))
const pages = readdirSync(dir, { recursive: true }).filter((file) => file.endsWith('.html'))
assert.equal(pages.length, 35)
for (const file of pages) {
  const url = new URL(file.replace(/index\.html$/, ''), base)
  const dom = new JSDOM(readFileSync(dir + file, 'utf8'), { url })
  const doc = dom.window.document
  assert.match(doc.querySelector('meta[name=robots]').content, /noindex/)
  for (const el of doc.querySelectorAll('[href], [src], meta[property="og:image"]')) {
    const target = new URL(el.getAttribute('href') ?? el.getAttribute('src') ?? el.content, url)
    assert.notEqual(target.host, 'info.zenlot.net', file)
    if (target.origin !== base.origin) continue
    assert(target.pathname.startsWith(base.pathname), file + ' ' + target)
    const path = target.pathname.slice(base.pathname.length)
    assert(
      existsSync(dir + path + (target.pathname.endsWith('/') ? 'index.html' : '')),
      file + ' ' + target,
    )
  }
  dom.window.close()
}
console.log('Verified staging links and noindex across ' + pages.length + ' pages.')
