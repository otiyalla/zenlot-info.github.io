type Properties = Record<string, string>
type Send = (event: string, extra?: Properties) => void
export function bindEvents(send: Send) {
  send('website_page_viewed')
  let started = false,
    completed = false
  const result = document.querySelector<HTMLElement>('.resultPrompt')
  function calculate() {
    if (!started) {
      started = true
      send('risk_calculator_started')
    }
    if (!completed && result && !result.hidden && result.classList.contains('edited')) {
      completed = true
      send('risk_calculation_completed')
    }
  }
  if (result)
    new MutationObserver(() => {
      if (started && !completed) calculate()
    }).observe(result, { attributeFilter: ['hidden'] })
  document.addEventListener('instrument-selected', () => queueMicrotask(calculate))
  document.addEventListener('input', ({ target }) => {
    if (
      target instanceof Element &&
      target.closest('.controls') &&
      !target.matches('[role=combobox]')
    )
      queueMicrotask(calculate)
  })
  document.addEventListener('change', ({ target }) => {
    if (!(target instanceof HTMLElement)) return
    if (target.matches('.book input')) send('report_preview_interacted')
    if (target instanceof HTMLSelectElement && target.matches('.langChoice'))
      send('website_language_changed', { language: target.value })
  })
  document.addEventListener(
    'click',
    ({ target }) => {
      if (!(target instanceof Element)) return
      const b = target.closest<HTMLElement>('a,button')
      if (!b) return
      const placement = b.closest('.codes')
        ? 'qr'
        : b.closest('.resultPrompt')
          ? 'calculator'
          : b.closest('header')
            ? 'header'
            : b.closest('.hero')
              ? 'hero'
              : b.closest('#download')
                ? 'download'
                : 'page'
      if (b.matches('.instagram')) send('instagram_clicked', { placement: 'footer' })
      else if (b instanceof HTMLAnchorElement && b.matches('[data-store],.directStore,.codes a'))
        send('app_store_clicked', {
          placement,
          platform: b.hostname === 'apps.apple.com' ? 'iOS' : 'Android',
        })
      else if (b.matches('.openScan')) send('download_qr_opened', { placement })
      else if (b.matches('[data-to=download]')) send('download_prompt_clicked', { placement })
      else if (b.matches('.workbookDownload')) send('sample_workbook_requested')
      else if (b.matches('[data-select],[data-day],.prev,.next')) send('sample_trade_selected')
      else if (b.matches('[data-entry],[data-win]')) send('trade_verdict_interacted')
      else if (b.matches('[data-copy]')) send('risk_copy_requested')
      else if (
        b.matches('.revealSteps[aria-expanded=false],.routeTabs button:not(.sheetDemo button)')
      )
        send('mt4_guide_viewed')
      else if (b.matches('.zoomTrigger,.earlyPreview')) send('app_screenshot_opened')
      else if (b.matches('[data-period],.sheetDemo .routeTabs button'))
        send('report_preview_interacted')
      else if (b.matches('[data-load],.verdictActions a')) send('sample_plan_loaded')
      else if (b.matches('.pips button,.defaultLevels,.fetchentry')) queueMicrotask(calculate)
      else if (b.dataset.page) send('website_page_link_clicked', { destination: b.dataset.page })
    },
    true,
  )
}
export function trackSite(t: (key: string) => string) {
  const token = import.meta.env.PUBLIC_MIXPANEL_TOKEN
  if (!token || navigator.doNotTrack === '1') return
  const button = document.querySelector<HTMLButtonElement>('.trackingPreferences')!
  const key = 'zenlot:analytics'
  let permission: string | null = null
  try {
    permission = localStorage.getItem(key)
  } catch {
    return
  }
  const dialog = document.createElement('dialog')
  dialog.className = 'choices'
  dialog.setAttribute('aria-label', t('Analytics preferences'))
  dialog.textContent = t('Allow anonymous usage analytics?')
  button.after(dialog)
  button.hidden = false
  button.onclick = () => {
    if (dialog.open) dialog.close()
    dialog.showModal()
  }
  let enabled = false,
    resetIdentity = () => {}
  // Declining also removes the anonymous identifier and any queued events.
  function forget() {
    try {
      resetIdentity()
      for (const name of Object.keys(localStorage))
        if (/^_{0,2}mp/.test(name) && name.includes(token)) localStorage.removeItem(name)
    } catch {}
  }
  window.addEventListener('storage', (e) => {
    if (e.key === key || e.key === null) {
      permission = e.newValue
      if (permission === 'allow') void start()
      else forget()
    }
  })
  async function start() {
    if (enabled) return
    enabled = true
    try {
      const { default: mp } = await import('mixpanel-browser')
      if (permission !== 'allow') {
        enabled = false
        return
      }
      mp.init(token, {
        hooks: {
          before_send_events(payload) {
            if (permission !== 'allow') return null
            const allowed = new Set([
              'token',
              'distinct_id',
              'time',
              '$insert_id',
              '$device_id',
              'page',
              'language',
              'schema_version',
              'destination',
              'placement',
              'platform',
            ])
            for (const name of Object.keys(payload.properties))
              if (!allowed.has(name)) delete payload.properties[name]
            return payload
          },
        },
        autocapture: false,
        track_pageview: false,
        record_sessions_percent: 0,
        persistence: 'localStorage',
        save_referrer: false,
        store_google: false,
        stop_utm_persistence: true,
        property_blacklist: [
          '$current_url',
          '$referrer',
          '$referring_domain',
          '$initial_referrer',
          '$initial_referring_domain',
        ],
        ip: false,
      })
      resetIdentity = () => mp.reset()
      bindEvents((event, props) => {
        if (permission === 'allow')
          mp.track(event, {
            schema_version: 1,
            page: document.documentElement.dataset.page || 'home',
            language: document.documentElement.lang,
            ...props,
          })
      })
    } catch {
      enabled = false
    }
  }
  for (const choice of ['Allow', 'Decline']) {
    const action = document.createElement('button')
    action.textContent = t(choice)
    action.onclick = () => {
      permission = choice.toLowerCase()
      try {
        localStorage.setItem(key, permission)
      } catch {}
      dialog.close()
      if (permission === 'allow') void start()
      else forget()
    }
    dialog.append(action)
  }
  if (permission !== 'allow') forget()
  if (!permission) dialog.show()
  else if (permission === 'allow') void start()
}
