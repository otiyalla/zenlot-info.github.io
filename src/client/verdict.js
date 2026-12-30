import { scoreSetupQuality } from '../engine/evaluation/engine/setup-quality'
import { scorePlanAdherence } from '../engine/evaluation/engine/plan-adherence'
import { scoreExecution } from '../engine/evaluation/engine/execution-grade'
import { computeVerdict } from '../engine/evaluation/engine/verdict'
import verdictCopy from '../content/verdict.json'
const verdictEngine = { scoreSetupQuality, scorePlanAdherence, scoreExecution, computeVerdict }
export function mount({ $, all, lang, planSummary, day, getActive }) {
  const active = getActive()
  function evaluateExample(engine, confirmed, widened, win, language) {
    const plan = {
      entryConditions: {
        requiresMomentumAlignment: true,
        requiresPattern: true,
        requiresPriceZone: true,
        requiresTimeConfluence: false,
      },
      stopRules: { placement: 'swing_extreme' },
    }
    const checklist = {
      momentum: { higherTfDirection: 'bullish', lowerTfReversal: confirmed },
      pattern: { identified: confirmed, confidence: confirmed ? 'medium' : 'low' },
      priceZone: { atSignificantLevel: true, confluence: true },
      timeConfluence: { inTimeZone: false },
      entryTrigger: { type: confirmed ? 'swing_entry' : 'market' },
      stopPlacement: { logic: 'swing_extreme' },
    }
    const trade = {
      id: 'example',
      direction: 'long',
      entryPrice: 1.08,
      stopLoss: 1.078,
      takeProfit: 1.084,
      closedPrice: win ? 1.084 : widened ? 1.077 : 1.078,
      targetR: 2,
      rMultiple: win ? 2 : widened ? -1.5 : -1,
      stopAdjustments: widened ? [{ oldStop: 1.078, newStop: 1.077 }] : [],
      closedAt: '2026-07-08T12:00:00Z',
    }
    const [, symbol, price, r, planned] = samples[chosen]
    const dist = symbol.endsWith('JPY') ? 0.15 : 0.0015
    const ratio = win ? (r > 0 ? r : 2) : chosen === 3 ? -0.6 : -1
    Object.assign(trade, {
      entryPrice: price,
      stopLoss: price - dist,
      takeProfit: price + dist * (r > 0 ? r : 2),
      targetR: r > 0 ? r : 2,
      closedPrice: price + ratio * dist,
      rMultiple: ratio,
    })
    $('.tradeKind').textContent =
      confirmed === planned && ratio === r ? 'Original trade' : 'What if…'
    $('.originalPlan').textContent = planSummary(chosen)
    const pre = {
      setupQuality: engine.scoreSetupQuality(checklist),
      planAdherence: engine.scorePlanAdherence(checklist, plan, language),
    }
    const grade = engine.scoreExecution(trade, checklist)
    return { pre, grade, trade, result: engine.computeVerdict(pre, grade, trade) }
  }
  function showVerdict() {
    const confirmed = $('[data-entry][aria-pressed=true]').dataset.entry === 'confirmed'
    const win = $('[data-win][aria-pressed=true]').dataset.win === 'yes'
    const { result, pre, grade } = evaluateExample(verdictEngine, confirmed, false, win, lang)
    const words = verdictCopy[lang]
    $('.gradeNumber').textContent = result.processScore
    $('.gauge').style.setProperty('--score', result.processScore + '%')
    $('.report').dataset.verdict = result.verdict
    $('.gradeTitle').textContent = words[result.matrix]
    $('.gradeLabel').textContent =
      words.process_score + (result.lucky ? ' · ' + words.lucky_badge : '')
    $('.nextFocus').textContent = words.focus_next.replace(
      '%{area}',
      words.focus[result.coachingFocus],
    )
    const measures = [
      ['Setup quality', pre.setupQuality.total],
      ['Plan adherence', pre.planAdherence.total],
      ['Execution', grade.overallExecutionScore],
    ]
    $('.metrics').innerHTML = measures
      .map(
        ([label, n]) =>
          '<div><span>' +
          label +
          '</span><i aria-hidden="true"><i style="width:' +
          n +
          '%"></i></i><b>' +
          n +
          '</b></div>',
      )
      .join('')
  }
  $('.scenario').addEventListener('click', (event) => {
    const choice = event.target.closest('button')
    if (!choice) return
    for (const btn of choice.parentElement.querySelectorAll('button'))
      btn.setAttribute('aria-pressed', btn === choice)
    showVerdict()
  })
  const samples = [
    ['Mon', 'GBP/USD', 1.265, 0.8, true],
    ['Tue', 'USD/JPY', 150, -1, true],
    ['Wed', 'EUR/USD', 1.085, 1.2, false],
    ['Thu', 'EUR/GBP', 0.857, -0.6, true],
    ['Fri', 'GBP/JPY', 190, 1.5, true],
  ]
  const onHome = !!$('.week')
  let chosen = onHome ? active : 2
  if (!onHome)
    try {
      const passed = sessionStorage.getItem('zenlot:trade')
      sessionStorage.removeItem('zenlot:trade')
      if (passed !== null && samples[+passed]) chosen = +passed
    } catch {}
  const tradePicker = $('.tradePicker')
  tradePicker.innerHTML = samples
    .map(([name], n) => '<button data-select="' + n + '">' + name + '</button>')
    .join('')
  tradePicker.onclick = (e) => {
    const n = e.target.closest('button')?.dataset.select
    if (n !== undefined) onHome ? day(+n) : chooseTrade(+n)
  }
  function chooseTrade(n) {
    chosen = n
    const [, pair, , r, confirmed] = samples[n]
    all('[data-select]').forEach((el, i) => el.setAttribute('aria-pressed', i === n))
    all('[data-entry]').forEach((el) =>
      el.setAttribute('aria-pressed', (el.dataset.entry === 'confirmed') === confirmed),
    )
    all('[data-win]').forEach((el) =>
      el.setAttribute('aria-pressed', (el.dataset.win === 'yes') === r > 0),
    )
    $('[data-win=yes]').innerHTML = '<span>Target hit</span> +' + (r > 0 ? r : 2) + 'R'
    $('[data-win=no]').innerHTML =
      n === 3 ? '<span>Early close</span> −0.6R' : '<span>Stopped out</span> −1R'
    $('.tradePair').textContent = pair
    showVerdict()
  }
  $('.original').onclick = () => chooseTrade(chosen)
  chooseTrade(chosen)
  if (onHome) {
    for (const a of all('a[data-page="trade-verdict"]'))
      a.addEventListener('click', () => {
        try {
          sessionStorage.setItem('zenlot:trade', chosen)
        } catch {}
      })
  } else {
    $('.verdictActions a').onclick = () => {
      try {
        sessionStorage.setItem(
          'zenlot:transfer-v3',
          JSON.stringify({ day: chosen, at: Date.now() }),
        )
      } catch {}
    }
  }

  return chooseTrade
}
