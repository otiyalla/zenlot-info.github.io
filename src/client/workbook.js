import exportCopy from '../content/export.json'
export function mount({ selectChoice, $, all, t, lang, locale }) {
  // Zenlot dev a4af4e6 · lib/reportExport.ts
  const shiftDays = (key, days) => {
    const [y, m, d] = key.split('-').map(Number)
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
  }
  function presetRange(preset, today) {
    const year = Number(today.slice(0, 4))
    switch (preset) {
      case 'last_30':
        return {
          from: shiftDays(today, -29),
          to: today,
        }
      case 'last_90':
        return {
          from: shiftDays(today, -89),
          to: today,
        }
      case 'this_year':
        return {
          from: `${year}-01-01`,
          to: today,
        }
      case 'last_year':
        return {
          from: `${year - 1}-01-01`,
          to: `${year - 1}-12-31`,
        }
    }
  }
  const rangeDays = ({ from, to }) =>
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1
  function rangeProblem(range, today, maxRangeDays) {
    if (range.from > range.to) return 'range_order'
    if (range.to > today) return 'range_future'
    if (rangeDays(range) > maxRangeDays) return 'range_too_long'
    return null
  }

  const dateFields = all('.dates input')
  function todayISO() {
    const now = new Date()
    return new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  }
  function choosePeriod(button) {
    selectChoice(button)
    const custom = button.dataset.period === 'custom'
    $('.dates').hidden = !custom
    if (!custom) {
      const range = presetRange(button.dataset.period, todayISO())
      dateFields[0].value = range.from
      dateFields[1].value = range.to
    }
    workbook()
  }
  function workbook() {
    const copy = exportCopy[lang],
      [from, to] = dateFields.map((input) => input.value)
    const selected = all('.book :checked')
    const range = { from, to },
      limit = 3660
    const error = from && to ? rangeProblem(range, todayISO(), limit) : 'missing'
    const fmt = (key) =>
      new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(key + 'T00:00Z'),
      )
    const days = rangeDays(range)
    $('.rangeStatus').textContent = !selected.length
      ? copy.pick_one
      : error === 'missing'
        ? t('Check the start and end dates.')
        : error
          ? copy[error].replace('%{max}', limit.toLocaleString(locale()))
          : copy[days === 1 ? 'range_summary_one' : 'range_summary']
              .replace('%{from}', fmt(from))
              .replace('%{to}', fmt(to))
              .replace('%{days}', days.toLocaleString(locale()))
              .replace(/\).+$/, ')')
    $('.workfile').hidden = !!error || !selected.length
    $('.workfile b').textContent = 'zenlot-report-' + from + '-to-' + to + '.xlsx'
    $('.sheetTabs').replaceChildren(
      ...selected.map((input) => {
        const item = document.createElement('span')
        item.textContent = copy['report_' + input.value]
        return item
      }),
    )
  }
  for (const button of all('[data-period]')) button.onclick = () => choosePeriod(button)
  $('.book').oninput = workbook
  choosePeriod($('[data-period="last_30"]'))

  return workbook
}
