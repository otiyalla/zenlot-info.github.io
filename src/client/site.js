import dictionary from '../content/translations.json'
import localPics from '../content/gallery.json'
import guideImages from '../content/guides.json'
import { trackSite } from './analytics'
const languages = ['en', 'fr', 'es', 'hi']
const lang = document.documentElement.lang
const root = document.getElementById('zwk'),
  $ = (s) => root.querySelector(s),
  all = (s) => [...root.querySelectorAll(s)]
const locale = () => ({ en: 'en-US', fr: 'fr-FR', es: 'es-ES', hi: 'hi-IN-u-nu-latn' })[lang]
const t = (k) => dictionary[k]?.[languages.indexOf(lang) - 1] ?? k
const decimal = (n, d = 2) =>
  n.toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d })
function translate(s) {
  if (lang === 'en') return s
  const key = s.replace(/\s+/g, ' ')
  if (Object.hasOwn(dictionary, key)) return t(key)
  if (s.includes(' · ')) return s.split(' · ').map(translate).join(' · ')
  return s
    .replace(/^Load (\w+)$/, (_, day) => t('Load') + ' ' + t(day))
    .replace(/^Balance /, t('Balance') + ' ')
    .replace(
      /^Enter (\w+) balance$/,
      (_, code) => ({ fr: 'Solde en ' + code, es: 'Saldo en ' + code, hi: code + ' में बैलेंस' })[lang],
    )
    .replace(
      /^1 (\w+) in (\w+)$/,
      (_, a, b) => '1 ' + a + { fr: ' en ' + b, es: ' en ' + b, hi: ' का भाव ' + b + ' में' }[lang],
    )
    .replace(/^Est\. loss at stop /, t('Est. loss at stop') + ' ')
    .replace(/^([\d,.\s]+) instruments$/, () => s.split(' ')[0] + ' ' + t('instruments'))
    .replace(/^(Stop loss|Take profit|Gold|Silver)(?= )/, t)
    .replace(/ (pips|lots|conversion)$/, (_, k) => ' ' + t(k))
}
const originals = new WeakMap()
function localize(node) {
  if (node.nodeType === 3) {
    if (!node.data.trim() || node.parentElement?.closest('script,style,.langChoice')) return
    if (!originals.has(node)) originals.set(node, node.data)
    const source = originals.get(node),
      value = source.replace(/\S[\s\S]*\S|\S/, translate)
    if (node.data !== value) node.data = value
  } else if (node.nodeType === 1) {
    for (const attr of ['aria-label', 'placeholder', 'alt']) {
      if (!node.hasAttribute(attr)) continue
      const map = originals.get(node) || {},
        current = node.getAttribute(attr)
      const source = map[attr]?.value === current ? map[attr].source : current
      const value = translate(source)
      map[attr] = { source, value }
      originals.set(node, map)
      if (value !== current) node.setAttribute(attr, value)
    }
    for (const child of node.childNodes) localize(child)
  }
}
const observer = new MutationObserver((records) => {
  observer.disconnect()
  for (const change of records) {
    if (change.type === 'attributes') localize(change.target)
    else change.addedNodes.forEach(localize)
  }
  observeLanguage()
})
function observeLanguage() {
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributeFilter: ['aria-label', 'placeholder', 'alt'],
  })
}

const onHome = !!$('.week')
let active = 2,
  shot = 0,
  chooseTrade,
  workbook,
  computeRiskCalculation
const prefix = (document.documentElement.dataset.base || '/').slice(0, -1)
const pics = [
  '/screens/369cbdc25366191eaf7f.png',
  '/screens/d4ebe096af8843fc38ac.jpeg',
  '/screens/c290c8c988fc0b4ceb69.jpeg',
]
const days = [
  [
    'Mon',
    '+0.8R',
    'GBP/USD',
    'Calm',
    'Followed plan',
    'I waited for the candle to close. By then I knew exactly where I’d get out if I was wrong.',
    [
      89, 80, 87, 69, 79, 81, 64, 55, 42, 52, 59, 43, 49, 40, 33, 37, 27, 33, 20, 28, 24, 35, 29,
      18,
    ],
  ],
  [
    'Tue',
    '−1.0R',
    'USD/JPY',
    'Calm',
    'Followed plan',
    'My stop was hit. I’d already decided how much to risk, so I closed the chart and went for a walk.',
    [
      34, 27, 41, 29, 39, 32, 25, 37, 43, 58, 51, 47, 64, 59, 62, 72, 64, 80, 89, 76, 82, 68, 74,
      82,
    ],
  ],
  [
    'Wed',
    '+1.2R',
    'EUR/USD',
    'FOMO',
    'Early entry',
    'I got in before the candle closed. The trade worked out, but I’d promised myself I’d wait.',
    [
      84, 76, 81, 69, 74, 57, 64, 48, 54, 68, 73, 58, 66, 53, 41, 30, 35, 26, 19, 32, 37, 25, 30,
      16,
    ],
  ],
  [
    'Thu',
    '−0.6R',
    'EUR/GBP',
    'Anxious',
    'Early exit',
    'I closed as soon as price pulled back. Looking at my chart now, I can’t find a reason in my plan for that exit.',
    [
      45, 33, 39, 51, 42, 37, 46, 32, 48, 58, 51, 69, 75, 62, 58, 70, 78, 82, 73, 60, 51, 57, 44,
      40,
    ],
  ],
  [
    'Fri',
    '+1.5R',
    'GBP/JPY',
    'Confident',
    'Followed plan',
    'I set a reminder for the candle close. It made waiting much easier than it was on Wednesday.',
    [
      81, 90, 75, 82, 72, 79, 68, 61, 50, 58, 48, 53, 37, 43, 32, 22, 32, 23, 13, 19, 30, 21, 29,
      18,
    ],
  ],
]

if (onHome)
  $('.days').innerHTML = days
    .map(
      (d, i) =>
        '<button data-day="' +
        i +
        '">' +
        d[0] +
        '<svg aria-hidden="true" viewBox="0 0 100 26" preserveAspectRatio="none"><polyline fill="none" stroke="currentColor" stroke-width="2.1" points="' +
        d[6].map((v, j) => j * 4.3 + ',' + v * 0.26).join(' ') +
        '"/></svg><b>' +
        d[1] +
        '</b></button>',
    )
    .join('')
function chart(v) {
  const e = 6,
    x = 18,
    at = (i) => 12 + i * 16
  return (
    '<svg class="chart" viewBox="0 0 392 135" role="img" aria-label="Illustrative candlestick chart showing trade entry and exit">' +
    [22, 49, 76, 103]
      .map((y) => '<path d="M0 ' + y + 'H392" stroke="#e3e9ec" stroke-dasharray="3 3"/>')
      .join('') +
    v
      .slice(1)
      .map((n, i) => {
        const m = v[i],
          col = n < m ? '#008578' : '#bd6351',
          y = Math.min(n, m) + 11
        return (
          '<path d="M' +
          at(i + 1) +
          ' ' +
          (y - 4 - (i % 5)) +
          'v' +
          (Math.abs(n - m) + 9 + (i % 5) + (i % 3)) +
          '" stroke="' +
          col +
          '" stroke-width="1.3"/><rect x="' +
          (at(i + 1) - 4.5) +
          '" y="' +
          y +
          '" width="9" height="' +
          Math.abs(n - m) +
          '" fill="' +
          col +
          '"/>'
        )
      })
      .join('') +
    [e, x]
      .map(
        (i) =>
          '<path d="M' +
          at(i) +
          ' ' +
          (v[i] + 11) +
          'V115" stroke="#0a3146" stroke-dasharray="2 3"/><circle cx="' +
          at(i) +
          '" cy="' +
          (v[i] + 11) +
          '" r="4" fill="#0a3146" stroke="white"/><text x="' +
          at(i) +
          '" y="131" fill="#41596a" text-anchor="middle" font-size="13">' +
          (i === e ? 'Entry' : 'Exit') +
          '</text>',
      )
      .join('') +
    '</svg>'
  )
}
function day(i) {
  active = i
  if (chooseTrade) chooseTrade(i)
  $('.load').textContent = 'Load ' + days[i][0] + ' · ' + days[i][2]
  const d = days[i]
  all('[data-day]').forEach((el, j) => el.setAttribute('aria-pressed', j === i))
  $('.readout').innerHTML =
    '<div class="flex ticker"><div>' +
    d[2] +
    '<small>Buy</small></div><small>15 min</small></div>' +
    chart(d[6]) +
    '<div class="tags">' +
    d[3] +
    ' &nbsp; / &nbsp; ' +
    d[4] +
    '</div><p>“' +
    d[5] +
    '”</p>'
}
function screen(i) {
  shot = i
  all('[data-shot]').forEach((el, j) => el.setAttribute('aria-expanded', i === j))
  const gallery = guideImages
  $('.appshot').src =
    prefix +
    ((i >= 3
      ? gallery[i === 3 ? 'match' : 'excel'][lang][document.documentElement.dataset.look]
      : null) ||
      localPics[lang]?.[document.documentElement.dataset.look]?.[i] ||
      (document.documentElement.dataset.look === 'dark' && darkPics[i]) ||
      pics[i])
  $('.appshot').alt = [
    'Zenlot post-trade reflection form',
    'Behavioural Insights and supporting trades',
    'Weekly analysis in Zenlot',
    'Possible duplicates in the Zenlot import review',
    'Export reports to Excel',
  ][i]
}
const themeChoice = $('.themeChoice'),
  systemDark = matchMedia('(prefers-color-scheme: dark)')
const themeKey = 'zenlot:theme'
const darkPics = [null, '/screens/411ccb2a7ee6b8e4385e.jpeg', '/screens/a138b1dbc730cf755576.jpeg']
function themeApply() {
  const mode = themeChoice.value,
    dark = mode === 'dark' || (mode === 'system' && systemDark.matches)
  document.documentElement.dataset.look = dark ? 'dark' : 'light'
  if (onHome) screen(shot)
  else syncPictures()
}
try {
  const saved = localStorage.getItem(themeKey)
  if (['light', 'dark', 'system'].includes(saved)) themeChoice.value = saved
} catch {}
themeChoice.onchange = () => {
  try {
    localStorage.setItem(themeKey, themeChoice.value)
  } catch {}
  themeApply()
}
systemDark.addEventListener('change', themeApply)
themeApply()

const menuButton = $('.menu'),
  navigation = $('nav')
function toggleNavigation(open) {
  navigation.classList.toggle('open', open)
  menuButton.setAttribute('aria-expanded', String(open))
  if (open) navigation.querySelector('button,a').focus({ preventScroll: true })
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    toggleNavigation(false)
    menuButton.focus()
  }
})
document.addEventListener('pointerdown', (event) => {
  if (navigation.classList.contains('open') && !event.target.closest('header'))
    toggleNavigation(false)
})
new ResizeObserver(() => {
  if (navigation.classList.contains('open') && !menuButton.getClientRects().length)
    toggleNavigation(false)
}).observe($('.site'))
if (onHome) {
  // The sample week shares the hero. The download CTA is separate from the section links.
  const sectionLinks = all('nav [data-to]').map((button) => ({
    button,
    section: $('[data-id="' + button.dataset.to + '"]'),
  }))
  sectionLinks.sort(
    (a, b) => a.section.getBoundingClientRect().top - b.section.getBoundingClientRect().top,
  )
  let currentLink, pendingScrollFrame
  function updateSection() {
    pendingScrollFrame = 0
    const headerBottom = $('.topbar').getBoundingClientRect().bottom
    const marker = headerBottom + Math.min(140, Math.max(14, (innerHeight - headerBottom) * 0.22))
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2
    let activeLink = sectionLinks[0].button
    for (const { button, section } of sectionLinks) {
      if (atEnd || section.getBoundingClientRect().top <= marker) activeLink = button
    }
    if (currentLink === activeLink) return
    currentLink?.removeAttribute('aria-current')
    for (const g of all('.groupBtn')) g.removeAttribute('aria-current')
    activeLink
      .closest('.navGroup')
      ?.querySelector('.groupBtn')
      .setAttribute('aria-current', 'location')
    activeLink.setAttribute('aria-current', 'location')
    currentLink = activeLink
  }
  function queueSectionUpdate() {
    if (!pendingScrollFrame) pendingScrollFrame = requestAnimationFrame(updateSection)
  }
  window.addEventListener('scroll', queueSectionUpdate, { passive: true })
  window.addEventListener('resize', queueSectionUpdate)
  window.addEventListener('pageshow', queueSectionUpdate)
  const layoutObserver = new ResizeObserver(queueSectionUpdate)
  for (const { section } of sectionLinks) layoutObserver.observe(section)
  layoutObserver.observe($('.site'))
  queueSectionUpdate()
}

root.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const t = b.dataset

  if (t.day) day(+t.day)
  if (b.matches('.prev,.next')) day((active + (b.matches('.prev') ? 4 : 1)) % 5)
  if (t.shot) screen(+t.shot)
  if (b.matches('.menu')) toggleNavigation(!navigation.classList.contains('open'))
  if (t.to) {
    toggleNavigation(false)
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    if (t.to === 'home') window.scrollTo({ top: 0, behavior })
    else $('[data-id="' + t.to + '"]').scrollIntoView({ block: 'start', behavior })
  }
})
const scanDialog = $('.scanDialog')
for (const trigger of all('.openScan')) trigger.onclick = () => scanDialog.showModal()
$('.closeScan').onclick = () => scanDialog.close()
scanDialog.onclick = (e) => {
  if (e.target === scanDialog) scanDialog.close()
}
function selectChoice(btn) {
  for (const choice of btn.parentElement.querySelectorAll('button'))
    choice.setAttribute('aria-pressed', String(choice === btn))
}
function updateLesson() {
  syncPictures()
  if ($('.book')) workbook()
  if ($('.exampleSize')) {
    const distance = Number($('[data-distance][aria-pressed=true]').dataset.distance)
    const example = computeRiskCalculation(
      {
        pair: 'EURUSD',
        direction: 'long',
        entryPrice: 1.085,
        stopPrice: 1.085 - distance / 10000,
        accountBalance: 10000,
        maxRiskPct: 1,
        targetPrice: null,
        exchangeRate: 1,
      },
      { context: 'prospective' },
    )
    $('.equation').textContent = '100 ÷ (' + distance + ' × 10)'
    $('.exampleSize').textContent = decimal(example.lotSizeRounded) + ' lots'
    $('.exampleLoss').textContent = 'USD ' + decimal(example.actualCapitalExposure)
  } else if ($('.reviewPanel')) {
    const match = $('[data-match][aria-pressed=true]')?.dataset.match
    const keep = $('[data-match="keep"]').getAttribute('aria-pressed') === 'true'
    const done = $('.reviewPanel').hidden
    $('.receiptInfo').textContent = !match
      ? 'Choose how to handle the AUD/USD match.'
      : match === 'link'
        ? done
          ? '2 imported · 1 linked · 1 skipped'
          : '2 new · 1 linked · 1 skipped'
        : done
          ? keep
            ? '3 imported · 1 skipped'
            : '2 imported · 2 skipped'
          : keep
            ? '3 ready · 1 skipped'
            : '2 ready · 2 skipped'
    $('.demoConfirm').disabled = !match || !$('.clockCheck input').checked
    $('.demoConfirm').hidden = done
    $('.undoImport').hidden = !done
  }
}
for (const choice of all('.practice .segments button'))
  choice.onclick = () => {
    selectChoice(choice)
    updateLesson()
  }
if ($('.reviewPanel')) {
  $('.clockCheck input').onchange = updateLesson
  $('.demoConfirm').onclick = () => {
    $('.reviewPanel').hidden = true
    updateLesson()
    $('.undoImport').focus({ preventScroll: true })
  }
  $('.undoImport').onclick = () => {
    $('.reviewPanel').hidden = false
    $('.clockCheck input').checked = false
    updateLesson()
    $('.clockCheck input').focus({ preventScroll: true })
  }
}
function syncPictures() {
  for (const img of all('[data-shot]')) {
    const src = guideImages[img.dataset.shot][lang]?.[document.documentElement.dataset.look]
    const details = img.closest('details')
    if (details) details.hidden = !src
    if (src && img.getAttribute('src') !== prefix + src) img.src = prefix + src
  }
}
for (const [i, btn] of all('.questionBox button').entries()) {
  btn.onclick = () => {
    selectChoice(btn)
    all('.questionBox p').forEach((p, n) => (p.hidden = n !== i))
  }
}
if ($('.weekly'))
  $('.weekly').onchange = () => {
    const count = all('.weekly :checked').length
    $('.weekly progress').value = count
    $('.weekly output').textContent = count + ' / 4'
  }
function collapseMenus(except) {
  for (const btn of all('.groupBtn'))
    if (btn !== except) {
      btn.setAttribute('aria-expanded', 'false')
      btn.nextElementSibling.hidden = true
    }
}
for (const btn of all('.groupBtn'))
  btn.onclick = () => {
    collapseMenus(btn)
    const box = btn.nextElementSibling
    box.hidden = !box.hidden
    btn.setAttribute('aria-expanded', String(!box.hidden))
  }
document.addEventListener('click', (e) => {
  if (!e.target.closest('.groupBtn')) collapseMenus()
  if (e.target.closest('nav a,nav [data-to]')) toggleNavigation(false)
})
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('.navGroup')) collapseMenus()
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const open = $('.groupBtn[aria-expanded=true]')
    if (open) {
      collapseMenus()
      if (open.getClientRects().length) open.focus()
    }
  }
})
for (const group of all('.routeTabs')) {
  const buttons = [...group.children]
  group.onclick = (e) => {
    const idx = buttons.indexOf(e.target.closest('button'))
    if (idx < 0) return
    buttons.forEach((button, n) => button.setAttribute('aria-pressed', idx === n))
    group.parentElement.querySelectorAll('.routeText').forEach((row, n) => (row.hidden = n !== idx))
  }
}
if ($('.earlyPreview'))
  $('.earlyPreview').onclick = () => {
    displayPicture(shot)
    zoom.showModal()
  }
function planSummary(n) {
  const number = (x) => x.toLocaleString(locale())
  return [
    t('Original plan'),
    t(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][n]) +
      ' · ' +
      ['GBP/USD', 'USD/JPY', 'EUR/USD', 'EUR/GBP', 'GBP/JPY'][n],
    t('Stop') + ' ' + number(15) + ' ' + t('pips'),
    t('Target') + ' ' + number([12, 30, 18, 30, 22.5][n]) + ' ' + t('pips'),
  ].join(' · ')
}
function refineLinks() {
  const download = $('.workbookDownload')
  if (download) download.href = prefix + '/sample-' + lang + '.xlsx'
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  if (mobile)
    for (const trigger of all('button[data-to="download"]')) {
      const store = $(
        'a[data-store="' + (/Android/i.test(navigator.userAgent) ? 'android' : 'ios') + '"]',
      )
      if (!store) continue
      const a = document.createElement('a')
      a.className = trigger.className + ' directStore'
      a.href = store.href
      a.append(...trigger.childNodes)
      trigger.replaceWith(a)
    }
}
const zoom = $('.zoom'),
  zoomImage = $('.zoom img'),
  zoomKeys = ['entry', 'week', 'match', 'excel']
let imageIndex = 0,
  touchStart = null
function displayPicture(i) {
  const home = $('.appshot')
  const count = home ? 5 : zoomKeys.length
  imageIndex = (i + count) % count
  if (home) {
    screen(imageIndex)
    zoomImage.src = home.src
    zoomImage.alt = home.alt
  } else {
    zoomImage.src =
      prefix + guideImages[zoomKeys[imageIndex]][lang][document.documentElement.dataset.look]
    zoomImage.alt = t(
      [
        'After the exit',
        'Weekly review',
        'Possible duplicates in the Zenlot import review',
        'Export reports to Excel',
      ][imageIndex],
    )
  }
  $('.zoomNav span').textContent = imageIndex + 1 + ' / ' + count
}
for (const img of all('.appshot,.journalPic')) {
  const open = document.createElement('button')
  open.className = 'zoomTrigger'
  open.setAttribute('aria-label', 'Zoom in')
  open.setAttribute('aria-haspopup', 'dialog')
  img.before(open)
  open.append(img)
  open.onclick = () => {
    displayPicture(img.matches('.appshot') ? shot : zoomKeys.indexOf(img.dataset.shot))
    zoom.showModal()
  }
}
$('.closeZoom').onclick = () => zoom.close()
zoom.onclick = (e) => {
  if (e.target === zoom) zoom.close()
}
all('.zoomNav button').forEach(
  (btn, i) => (btn.onclick = () => displayPicture(imageIndex + (i ? 1 : -1))),
)
zoom.onkeydown = (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
    displayPicture(imageIndex + (e.key === 'ArrowLeft' ? -1 : 1))
}
zoom.ontouchstart = (e) => {
  touchStart = e.touches.length === 1 ? e.touches[0].clientX : null
}
zoom.ontouchend = (e) => {
  if (touchStart === null) return
  const dx = e.changedTouches[0].clientX - touchStart
  if (Math.abs(dx) > 60) displayPicture(imageIndex + (dx > 0 ? -1 : 1))
  touchStart = null
}
zoom.setAttribute('aria-label', 'Zoom in')
refineLinks()
if ($('.revealSteps'))
  $('.revealSteps').onclick = function () {
    this.setAttribute('aria-expanded', this.getAttribute('aria-expanded') !== 'true')
  }

$('.langChoice').value = lang
$('.langChoice').onchange = (e) => {
  const selected = e.target.value
  try {
    localStorage.setItem('zenlot:lang', selected)
  } catch {}
  const dest = new URL(document.querySelector('link[hreflang="' + selected + '"]').href)
  // A leftover ?lang= would override the choice on the root page.
  const query = new URLSearchParams(location.search)
  query.delete('lang')
  location.assign(dest.pathname + (String(query) && '?' + query) + location.hash)
}
const current = document.documentElement.dataset.page
if (current)
  for (const a of all('nav [data-page]')) {
    if (a.dataset.page !== current) continue
    a.setAttribute('aria-current', 'page')
    a.closest('.navGroup')?.querySelector('button').setAttribute('aria-current', 'page')
  }
for (const [i, btn] of all('.groupBtn').entries()) {
  btn.nextElementSibling.id = 'nav-group-' + i
  btn.setAttribute('aria-controls', btn.nextElementSibling.id)
}
root.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-to]')
  if (!btn) return
  const section = btn.dataset.to === 'home' ? $('#intro') : $('[data-id="' + btn.dataset.to + '"]')
  if (section) {
    section.tabIndex = -1
    section.focus({ preventScroll: true })
  }
})

async function init() {
  const ctx = {
    selectChoice,
    $,
    all,
    root,
    lang,
    t,
    decimal,
    locale,
    day,
    planSummary,
    getActive: () => active,
  }
  const [calc, verdict, book] = await Promise.all([
    $('.risk') ? import('./calculator.js') : null,
    $('.tradePicker') ? import('./verdict.js') : null,
    $('.book') ? import('./workbook.js') : null,
  ])
  if (calc) computeRiskCalculation = calc.mount(ctx)
  if (verdict) chooseTrade = verdict.mount(ctx)
  if (book) workbook = book.mount(ctx)
  if (onHome) day(active)
  else updateLesson()
  localize(root)
  observeLanguage()
  trackSite(t)
}
init()
