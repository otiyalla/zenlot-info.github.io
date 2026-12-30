import { computeRiskCalculation, RiskCalculationError } from '../engine/risk/engine/calculations'
import { getInstrumentType, getPipSize } from '../engine/risk/engine/instruments'
import catalogStart from '../content/catalog.json'
import { api } from './quotes'
export function mount({ $, all, root, t, decimal, locale, planSummary, getActive }) {
  let catalog = catalogStart,
    source = 'Zenlot'
  const field = (n) => $('.risk [name="' + n + '"]')
  const examples = {
    'EUR/USD': [1.085, 1.0825, 1.088],
    'GBP/USD': [1.265, 1.262, 1.2674],
    'AUD/USD': [0.658, 0.656, 0.662],
    'NZD/USD': [0.612, 0.609, 0.618],
    'USD/JPY': [150, 149.5, 151, 150],
    'GBP/JPY': [190, 189.6, 190.6, 150],
    'EUR/JPY': [162, 161.6, 162.8, 150],
    'EUR/GBP': [0.857, 0.855, 0.861, 1.26],
    'USD/CAD': [1.36, 1.357, 1.366, 1.36],
    'USD/CHF': [0.88, 0.8775, 0.885, 0.88],
  }
  const fmt = (s) => s.slice(0, 3) + '/' + s.slice(3)
  const sym = () => field('pair').value.replace('/', '')
  const acct = () => field('account').value
  const route = () => sym().slice(-3) + acct()
  let priceMode = 'sample'
  const hint = (txt) => {
    priceMode = txt.startsWith('Sample')
      ? 'sample'
      : txt.startsWith('Manual')
        ? 'manual'
        : txt.startsWith('No fresh')
          ? 'missing'
          : txt.startsWith('Entry snapshot')
            ? 'old'
            : txt.startsWith('Checking')
              ? 'waiting'
              : 'live'
    const state = $('.priceState')
    state.dataset.mode = priceMode
    state.textContent = {
      live: 'Live quote',
      sample: 'Sample price',
      manual: 'Manual price',
      missing: 'Quote unavailable',
      old: 'Last quote',
      waiting: '',
    }[priceMode]
    $('.entryinfo').textContent = txt
  }

  const stamp = (data) =>
    data.provider + ' · ' + new Date(data.time).toLocaleTimeString(locale()) + ' · ' + data.path
  const nowOK = (d) =>
    d &&
    d.rate > 0 &&
    Number.isFinite(d.rate) &&
    Date.now() - d.time < 300000 &&
    d.time <= Date.now() + 15000

  let manual = false,
    quote = null,
    fxVersion = 0,
    entryVersion = 0,
    loading = false,
    entrySnapshot = null
  const search = field('search'),
    menu = $('.pairs')
  let options = [],
    activeIndex = 0
  const nameOf = (s) => (s.startsWith('XAU') ? 'Gold' : s.startsWith('XAG') ? 'Silver' : '')
  const favorites = ['EURUSD', 'GBPUSD', 'USDJPY', 'XAUUSD', 'XAGUSD', 'AUDUSD', 'USDCAD', 'USDCHF']
  function countSymbols() {
    $('.catalog').textContent = '1,500+ instruments · 9 account currencies'
  }
  function closeList() {
    search.setAttribute('aria-expanded', 'false')
    search.removeAttribute('aria-activedescendant')
    search.value = field('pair').value
    menu.hidden = true
  }
  function mark(index) {
    const last = menu.children[activeIndex]
    if (last) last.classList.remove('highlight')
    activeIndex = Math.max(0, Math.min(index, options.length - 1))
    const option = menu.children[activeIndex]
    if (!options.length || !option) {
      search.removeAttribute('aria-activedescendant')
      return
    }
    option.classList.add('highlight')
    search.setAttribute('aria-activedescendant', option.id)
    if (option.offsetTop < menu.scrollTop) menu.scrollTop = option.offsetTop
    if (option.offsetTop + option.offsetHeight > menu.scrollTop + menu.clientHeight)
      menu.scrollTop = option.offsetTop + option.offsetHeight - menu.clientHeight
  }
  function openList(query = '') {
    const alias = new Map([
      ['or', 'XAU'],
      ['oro', 'XAU'],
      ['सोना', 'XAU'],
      ['argent', 'XAG'],
      ['plata', 'XAG'],
      ['चाँदी', 'XAG'],
      ['चांदी', 'XAG'],
    ])
    const key =
      alias.get(query.trim().toLowerCase()) ||
      query
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .replace('GOLD', 'XAU')
        .replace('SILVER', 'XAG')
    const matches = catalog.filter((s) => s.includes(key))
    const top = key
      ? matches.filter((s) => s.startsWith(key))
      : [sym(), ...favorites].filter((s) => matches.includes(s))
    options = [
      ...new Set([
        ...(key ? favorites.filter((s) => matches.includes(s) && s.startsWith(key)) : []),
        ...top,
        ...matches,
      ]),
    ]
    menu.innerHTML = options.length
      ? options
          .map(
            (s, i) =>
              '<div role="option" id="pair-' +
              s +
              '" data-index="' +
              i +
              '" aria-selected="' +
              (s === sym()) +
              '">' +
              fmt(s) +
              '<small>' +
              nameOf(s) +
              (s === sym() ? ' ✓' : '') +
              '</small></div>',
          )
          .join('')
      : '<div class="empty">No matching instrument</div>'
    menu.hidden = false
    menu.scrollTop = 0
    search.setAttribute('aria-expanded', 'true')
    mark(0)
  }
  function choose(i) {
    if (options[i]) {
      setup(fmt(options[i]), false)
      search.blur()
      document.dispatchEvent(new Event('instrument-selected'))
    }
  }
  search.onfocus = () => {
    search.select()
    openList()
  }
  search.onclick = () => {
    if (menu.hidden) openList()
    if (search.value === field('pair').value) search.select()
  }
  search.oninput = () => openList(search.value)
  search.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      closeList()
      search.select()
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (menu.hidden) openList()
      else choose(activeIndex)
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (menu.hidden) openList()
      else mark(activeIndex + (e.key === 'ArrowDown' ? 1 : -1))
    }
  }
  menu.onmousedown = (e) => e.preventDefault()
  menu.onclick = (e) => {
    const opt = e.target.closest('[data-index]')
    if (opt) choose(+opt.dataset.index)
  }
  $('.picker').addEventListener('focusout', (e) => {
    if (!$('.picker').contains(e.relatedTarget)) closeList()
  })
  document.addEventListener('pointerdown', (e) => {
    if (!menu.hidden && !$('.picker').contains(e.target)) closeList()
  })
  $('.toggleList').onmousedown = (e) => e.preventDefault()
  $('.toggleList').onclick = () => {
    if (menu.hidden) {
      search.focus()
      openList()
      search.select()
    } else closeList()
  }
  countSymbols()
  const DEFAULT_TP_PIPS = [20, 40, 60]
  const DEFAULT_SL_PIPS = [15, 30]
  const getDecimalPlaces = (pips) => (1 / pips).toString().length
  function getSuggestedStopLoss(execution, entry, pipValue, SL_RULES) {
    return SL_RULES.map((rule) => {
      const decimalPlaces = getDecimalPlaces(pipValue)
      const pips = rule.pips
      if (entry <= 0)
        return {
          value: '0',
          pips: 0,
        }
      const value =
        execution === 'buy'
          ? (entry - pips * pipValue).toFixed(decimalPlaces)
          : (entry + pips * pipValue).toFixed(decimalPlaces)
      return {
        value,
        pips,
      }
    })
  }
  function getSuggestedTakeProfit(execution, entry, pipValue, TP_RULES) {
    return TP_RULES.map((rule) => {
      const decimalPlaces = getDecimalPlaces(pipValue)
      const pips = rule.pips
      const value =
        execution === 'buy'
          ? (entry + pips * pipValue).toFixed(decimalPlaces)
          : (entry - pips * pipValue).toFixed(decimalPlaces)
      return {
        value,
        pips,
      }
    })
  }
  function getPipValue(entryPrice) {
    const words = entryPrice.toString().split('.')
    const pips = words[1]
    const length = pips.length < 2 ? 0 : pips.length - 2
    const zeros = new Array(length).fill(0).join('')
    return `0.${zeros}1`
  }
  const preset = { stop: DEFAULT_SL_PIPS, target: DEFAULT_TP_PIPS }
  const selectedPips = {}
  function quoteDigits() {
    return sym().includes('JPY') || sym().includes('XAG') ? 3 : sym().includes('XAU') ? 2 : 5
  }
  function updateLevels(reset = false) {
    const entry = Number(field('entry').value),
      side = field('side').value.toLowerCase()
    // Keep trailing zeroes when inferring the app's pip unit from quote precision.
    const pip = Number(getPipValue((1).toFixed(quoteDigits())))
    for (const key of ['stop', 'target']) {
      if (reset) selectedPips[key] = preset[key][0]
      const distance = selectedPips[key],
        el = field(key)
      if (distance !== null) {
        const suggest = key === 'stop' ? getSuggestedStopLoss : getSuggestedTakeProfit
        const price = entry > 0 ? suggest(side, entry, pip, [{ pips: distance }])[0].value : ''
        el.value =
          Number(price) > 0 &&
          (Number(price) - entry) * (side === 'buy' ? 1 : -1) * (key === 'stop' ? -1 : 1) > 0
            ? price
            : ''
        el.placeholder = entry > 0 ? 'Enter price' : 'Waiting for entry'
      }
      const status = $('.mode-' + key)
      status.textContent =
        distance === null
          ? el.value
            ? 'Manual'
            : 'Cleared'
          : entry > 0 && !el.value
            ? 'Set manually'
            : 'Auto'
      all('[data-level="' + key + '"]').forEach((b) =>
        b.setAttribute('aria-pressed', Number(b.dataset.pips) === distance),
      )
    }
  }
  for (const key of ['stop', 'target']) {
    const choices = $('.choices-' + key)
    for (const n of preset[key]) {
      const b = document.createElement('button')
      b.type = 'button'
      b.dataset.level = key
      b.dataset.pips = n
      b.textContent = n
      b.setAttribute(
        'aria-label',
        (key === 'stop' ? 'Stop loss' : 'Take profit') + ' ' + n + ' pips',
      )
      b.onclick = () => {
        selectedPips[key] = n
        updateLevels()
        calculate()
      }
      choices.append(b)
    }
    choices.insertAdjacentHTML('beforeend', '<small>pips</small>')
  }
  $('.defaultLevels').onclick = () => {
    updateLevels(true)
    calculate()
  }

  function setup(pair, example = true) {
    entryVersion++
    entrySnapshot = null
    $('.fetchentry').disabled = false
    field('pair').value = pair
    closeList()
    const vals = example ? examples[pair] : null
    if (example) field('side').value = 'Buy'
    field('entry').value = vals?.[0] ?? ''
    updateLevels(true)
    hint(vals ? 'Sample prices. Select an instrument for a live entry.' : 'Checking market price…')
    if (!example) requestEntry()
    changeConversion()
  }
  function changeConversion() {
    fxVersion++
    quote = null
    loading = false
    manual = false
    field('rate').value = ''
    $('.bal').textContent = 'Balance (' + acct() + ')'
    $('.conversion').hidden = true
    $('.manual').textContent = 'Enter rate manually'
    $('.refresh').disabled = false
    const needs = !!sym() && sym().slice(3) !== acct()
    $('.refresh').hidden = $('.manual').hidden = !needs
    $('.path').textContent = needs ? fmt(route()) + ' conversion' : 'Account currency · ' + acct()
    $('.conversion span').textContent = '1 ' + sym().slice(3) + ' in ' + acct()
    if (needs) refresh()
    else {
      $('.fxinfo').textContent = sym() ? 'No conversion needed.' : 'Choose an instrument.'
      calculate()
    }
  }
  async function refresh() {
    if (!sym() || sym().slice(3) === acct() || loading || manual) return
    const id = ++fxVersion
    loading = true
    $('.refresh').disabled = true
    if (!nowOK(quote)) {
      quote = null
      $('.fxinfo').textContent = 'Checking the latest rate…'
      calculate()
    }
    const d = await api('convert/' + route())
    if (id !== fxVersion) return
    loading = false
    $('.refresh').disabled = false
    if (nowOK(d)) quote = d
    if (!nowOK(quote)) quote = null
    $('.fxinfo').textContent = quote
      ? '1 ' +
        sym().slice(3) +
        ' = ' +
        Number(quote.rate.toPrecision(9)) +
        ' ' +
        acct() +
        ' · ' +
        stamp(quote) +
        (nowOK(d) ? '' : ' · Last valid quote')
      : 'No fresh quote. Refresh or enter a rate manually.'
    calculate()
  }
  $('.refresh').onclick = refresh
  $('.manual').onclick = () => {
    manual = !manual
    fxVersion++
    loading = false
    quote = null
    $('.refresh').disabled = manual
    $('.conversion').hidden = !manual
    $('.manual').textContent = manual ? 'Use live rate' : 'Enter rate manually'
    if (manual) {
      $('.fxinfo').textContent = 'Manual conversion · Updates paused'
      field('rate').focus()
      calculate()
    } else refresh()
  }
  $('.fetchentry').onclick = () => requestEntry()
  async function requestEntry() {
    if (!sym()) return
    const id = ++entryVersion
    $('.fetchentry').disabled = true
    hint('Checking market price…')
    const d = await api('entry/' + sym())
    if (id !== entryVersion) return
    $('.fetchentry').disabled = false
    if (!nowOK(d)) {
      hint('No fresh quote. Enter a price or retry.')
      calculate()
      return
    }
    const digits = quoteDigits()
    entrySnapshot = d
    field('entry').value = Number(d.rate.toFixed(digits)) || Number(d.rate.toPrecision(8))
    updateLevels()
    hint(stamp(d))
    calculate()
  }
  const cash = (n) =>
    n.toLocaleString(locale(), {
      style: 'currency',
      currency: acct(),
      currencyDisplay: 'code',
      minimumFractionDigits: 2,
      maximumFractionDigits: Math.abs(n) < 0.01 ? 8 : 2,
    })
  function calculate() {
    const val = (n) => Number(field(n).value),
      pair = field('pair').value,
      q = pair.slice(-3),
      sign = field('side').value === 'Buy' ? 1 : -1
    const accountBalance = val('balance'),
      maxRiskPct = val('risk'),
      entryPrice = val('entry'),
      stopPrice = val('stop'),
      target = val('target'),
      rate = q === acct() ? 1 : manual ? val('rate') : nowOK(quote) ? quote.rate : 0,
      hasTarget = field('target').value !== ''
    const out = $('.output'),
      fail = (msg) => {
        $('.copyBar').hidden = true
        $('.resultPrompt').hidden = true
        $('.mini').textContent = msg
        out.innerHTML =
          '<div>Position size</div><strong class="err">' +
          msg +
          '</strong><p>Adjust the inputs to see the updated estimate.</p>'
      }
    if (!pair) return fail('Select an instrument.')
    if (!(rate > 0))
      return fail(
        manual
          ? 'Enter a positive conversion rate.'
          : loading
            ? 'Getting the conversion rate…'
            : 'A fresh conversion rate is required.',
      )
    if (!(accountBalance > 0 && accountBalance <= 1e12))
      return fail('Enter a positive account balance up to 1 trillion.')
    if (!(maxRiskPct > 0 && maxRiskPct <= 100))
      return fail('Risk must be above 0% and at most 100%.')
    if (!entryPrice && $('.fetchentry').disabled) return fail('Getting the entry price…')
    if (!entryPrice) return fail('Enter a price or refresh the quote.')
    if (!stopPrice) return fail('Enter your stop loss.')
    if (![entryPrice, stopPrice, rate].every((n) => n > 0 && Number.isFinite(n)))
      return fail('Enter positive prices and a valid conversion rate.')
    if (sign * (entryPrice - stopPrice) <= 0)
      return fail(
        sign > 0 ? 'For a buy, set the stop below entry.' : 'For a sell, set the stop above entry.',
      )
    if (
      field('target').validity.badInput ||
      (hasTarget && (!(target > 0) || sign * (target - entryPrice) <= 0))
    )
      return fail(
        sign > 0
          ? 'Set the target above entry or leave it blank.'
          : 'Set the target below entry or leave it blank.',
      )
    const symbol = pair.replace('/', ''),
      pipSize = getPipSize(symbol),
      exchangeRate = rate
    if (!Number.isFinite(exchangeRate * 100000)) return fail('Check the conversion rate.')

    let r
    try {
      r = computeRiskCalculation(
        {
          pair: symbol,
          direction: sign > 0 ? 'long' : 'short',
          entryPrice,
          stopPrice,
          targetPrice: hasTarget ? target : null,
          accountBalance,
          maxRiskPct,
          exchangeRate,
        },
        { context: 'prospective' },
      )
    } catch (err) {
      return fail(err instanceof RiskCalculationError ? err.message : 'Check trade inputs.')
    }
    const rr = r.rewardToRisk
    if (!Number.isFinite(r.lotSize) || !Number.isFinite(r.actualCapitalExposure))
      return fail('Check prices and rate.')
    if (hasTarget && !Number.isFinite(rr)) return fail('Check the target price.')
    const rows = [
      ['Risk limit', cash(r.maxCapitalExposure)],
      ['Estimated loss at stop', cash(r.actualCapitalExposure)],
      ['Potential profit at target', hasTarget ? cash(r.actualCapitalExposure * rr) : '—'],
      [
        'Stop distance',
        getInstrumentType(symbol) === 'forex'
          ? Number(r.stopDistancePips.toPrecision(7)) + ' pips'
          : Number(Math.abs(entryPrice - stopPrice).toPrecision(8)) + ' ' + q,
      ],
      ['Reward to risk', rr === null ? '—' : decimal(rr) + ' : 1'],
    ]
    $('.mini').innerHTML =
      '<b>' +
      decimal(r.lotSizeRounded) +
      ' lots</b><span>Est. loss at stop ' +
      cash(r.actualCapitalExposure) +
      '</span>'
    $('.copyBar').hidden = false
    $('.resultPrompt').hidden = false
    out.innerHTML =
      '<div>' +
      pair +
      ' · ' +
      field('side').value +
      ' · Position size</div><strong>' +
      decimal(r.lotSizeRounded) +
      ' lots</strong>' +
      rows.map((row) => '<div class="flex">' + row[0] + '<b>' + row[1] + '</b></div>').join('')
  }

  field('account').onchange = () => {
    field('balance').value = ''
    changeConversion()
    field('balance').placeholder = 'Enter ' + acct() + ' balance'
  }
  $('.controls').addEventListener('input', (e) => {
    if (e.target.type !== 'number') return
    if (e.target.name === 'entry') {
      entryVersion++
      $('.fetchentry').disabled = false
      entrySnapshot = null
      hint('Manual entry. Refresh to replace it.')
      updateLevels()
    }
    if (['stop', 'target'].includes(e.target.name)) {
      selectedPips[e.target.name] = null
      updateLevels()
    }
    calculate()
  })
  field('rate').oninput = calculate
  field('side').onchange = () => {
    updateLevels(true)
    calculate()
  }
  $('.reset').onclick = () => {
    field('account').value = 'USD'
    field('balance').value = 10000
    field('risk').value = 1
    setup('EUR/USD')
  }
  setup('EUR/USD')
  const promptBox = $('.resultPrompt')
  let appliedDay = null
  function updatePrompt(edited) {
    promptBox.classList.toggle('edited', edited)
  }
  function showLoadedPlan() {
    const label = $('.loadedPlan')
    label.hidden = appliedDay === null
    label.textContent = label.hidden ? '' : planSummary(appliedDay)
  }
  function userEdit() {
    appliedDay = null
    showLoadedPlan()
    updatePrompt(true)
  }
  $('.controls').addEventListener('input', (e) => {
    if (e.target.type === 'number' || e.target.tagName === 'SELECT') userEdit()
  })
  document.addEventListener('instrument-selected', userEdit)
  root.addEventListener('click', (e) => {
    if (e.target.closest('.pips button,.defaultLevels,.fetchentry')) userEdit()
    if (e.target.closest('.reset')) {
      appliedDay = null
      showLoadedPlan()
      updatePrompt(false)
    }
  })
  const bridgeKey = 'zenlot:transfer-v3'
  const fields = ['pair', 'side', 'account', 'balance', 'risk', 'entry', 'stop', 'target', 'rate']
  function transfer(state) {
    try {
      sessionStorage.setItem(bridgeKey, JSON.stringify({ ...state, at: Date.now() }))
    } catch {}
  }
  function receive() {
    try {
      const state = JSON.parse(sessionStorage.getItem(bridgeKey))
      sessionStorage.removeItem(bridgeKey)
      if (!state || Date.now() - state.at > 60000) return
      if (state.day !== undefined) {
        applySample(state.day)
        return true
      }
      if (!/^[A-Z]{3}[/][A-Z]{3}$/.test(state.pair) || !['Buy', 'Sell'].includes(state.side)) return
      field('account').value = state.account
      if (!acct()) {
        field('account').value = 'USD'
        return
      }
      field('pair').value = state.pair
      closeList()
      for (const key of fields.slice(1)) field(key).value = state[key]
      appliedDay = Number.isInteger(state.appliedDay) ? state.appliedDay : null
      showLoadedPlan()
      updatePrompt(!!state.edited)
      Object.assign(selectedPips, state.pips)
      updateLevels()
      entrySnapshot = state.entrySnapshot
      if (entrySnapshot && nowOK(entrySnapshot)) hint(stamp(entrySnapshot))
      else if (state.priceMode === 'sample')
        hint('Sample prices. Select an instrument for a live entry.')
      else if (state.priceMode === 'manual') hint('Manual entry. Refresh to replace it.')
      else hint('Entry snapshot is over five minutes old. Request a new quote or edit it.')
      changeConversion()
      if (state.manual && sym().slice(3) !== acct()) {
        $('.manual').click()
        field('rate').value = state.rate
        field('rate').blur()
      }
      calculate()
      return true
    } catch {}
  }
  function applySample(i) {
    const pair = ['GBP/USD', 'USD/JPY', 'EUR/USD', 'EUR/GBP', 'GBP/JPY'][i]
    if (!pair) return
    appliedDay = i
    showLoadedPlan()
    updatePrompt(false)
    setup(pair)
    selectedPips.target = [12, 30, 18, 30, 22.5][i]
    updateLevels()
    calculate()
  }
  function loadTrade() {
    applySample(getActive())
  }
  const changingLanguage = consumeLanguageTransfer()
  function consumeLanguageTransfer() {
    try {
      const route = sessionStorage.getItem('zenlot:language-transfer')
      sessionStorage.removeItem('zenlot:language-transfer')
      return route !== null && route === document.documentElement.dataset.page
    } catch {
      return false
    }
  }
  const handedOff = $('.standaloneRisk') || changingLanguage ? receive() : false
  if (!$('.standaloneRisk'))
    for (const anchor of all('a[data-page="risk-calculator"]')) {
      anchor.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        rememberForm()
      })
    }
  for (const b of all('[data-copy]'))
    b.onclick = async () => {
      const bar = $('.copyBar'),
        msg = bar.querySelector('span'),
        box = bar.querySelector('textarea')
      const text =
        b.dataset.copy === 'results'
          ? $('.output').innerText
          : [
              field('pair').value,
              field('side').selectedOptions[0].textContent,
              ...['entry', 'stop', 'target'].map(
                (k, i) =>
                  t(['Entry price', 'Stop loss', 'Take profit'][i]) + ' ' + (field(k).value || '—'),
              ),
              $('.output strong').textContent,
            ].join(' · ')
      box.hidden = true
      try {
        await navigator.clipboard.writeText(text)
        msg.textContent = 'Copied'
      } catch {
        box.hidden = false
        box.value = text
        box.focus()
        box.select()
        msg.textContent = 'Select and copy'
      }
    }
  $('.controls').addEventListener('input', () => {
    $('.copyBar span').textContent = ''
    $('.copyBar textarea').hidden = true
  })
  try {
    const pref = localStorage.getItem('zenlot:currency')
    if (
      pref &&
      [...field('account').options].some((o) => o.value === pref) &&
      !handedOff &&
      pref !== 'USD'
    ) {
      field('account').value = pref
      field('account').onchange()
    }
  } catch {}
  field('account').addEventListener('change', () => {
    try {
      localStorage.setItem('zenlot:currency', acct())
    } catch {}
  })

  api('catalog').then((d) => {
    if (
      Array.isArray(d?.catalog) &&
      d.catalog.every((x) => typeof x === 'string' && /^[A-Z]{6}$/.test(x)) &&
      d.catalog.includes(sym())
    ) {
      catalog = d.catalog
      source = d.source
      countSymbols()
      if (!menu.hidden) openList(search.value === field('pair').value ? '' : search.value)
    }
  })
  function expire() {
    if (quote && !nowOK(quote)) {
      quote = null
      $('.fxinfo').textContent = 'Conversion expired.'
      calculate()
      if (!document.hidden) refresh()
    }
    if (entrySnapshot && !nowOK(entrySnapshot)) {
      entrySnapshot = null
      hint('Entry snapshot is over five minutes old. Request a new quote or edit it.')
    }
  }
  setInterval(expire, 5000)
  document.addEventListener('visibilitychange', () => {
    expire()
    if (!document.hidden) refresh()
  })
  setInterval(() => {
    if (
      !document.hidden &&
      $('.risk').getBoundingClientRect().bottom > 0 &&
      $('.risk').getBoundingClientRect().top < innerHeight
    )
      refresh()
  }, 60000)

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-load]')) loadTrade()
  })
  function rememberForm() {
    transfer({
      appliedDay,
      edited: promptBox.classList.contains('edited'),
      ...Object.fromEntries(fields.map((k) => [k, field(k).value])),
      pips: selectedPips,
      priceMode,
      manual,
      entrySnapshot,
    })
  }
  $('.langChoice').addEventListener('change', () => {
    try {
      sessionStorage.setItem('zenlot:language-transfer', document.documentElement.dataset.page)
    } catch {}
    rememberForm()
  })
  return computeRiskCalculation
}
